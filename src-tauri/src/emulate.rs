//! Starting a ROM in an emulator from the library.
//!
//! A ROM is not a program: something has to run it. Handing it to the
//! operating system only works when its file type is associated with an
//! emulator, which it rarely is (Windows then asks "how do you want to open
//! this file?"). So Play looks in the library for an emulator of the ROM's
//! system and starts that with the ROM's path as an argument, which is how
//! nearly every emulator is started from a command line.

use crate::store::Game;
use std::path::{Path, PathBuf};

/// The program inside a macOS application bundle (`PCSX2.app`). A bundle is
/// a folder and cannot be run itself; `open` could start it, but hands the
/// ROM over as a document to open, which not every emulator acts on, while
/// the program inside takes it as an ordinary argument.
///
/// The name comes from `CFBundleExecutable` in `Contents/Info.plist`; if
/// that cannot be read (a binary plist), from the file in `Contents/MacOS`
/// named like the bundle, or the only file there.
pub fn bundle_executable(bundle: &Path) -> Option<PathBuf> {
    let dir = bundle.join("Contents").join("MacOS");
    if !dir.is_dir() {
        return None;
    }
    let from_plist = std::fs::read(bundle.join("Contents").join("Info.plist")).ok().and_then(|bytes| {
        let text = String::from_utf8_lossy(&bytes);
        let after = &text[text.find("<key>CFBundleExecutable</key>")?..];
        let start = after.find("<string>")? + "<string>".len();
        let end = start + after[start..].find("</string>")?;
        Some(after[start..end].trim().to_string())
    });
    if let Some(path) = from_plist.map(|name| dir.join(name)).filter(|p| p.is_file()) {
        return Some(path);
    }
    if let Some(path) = bundle.file_stem().map(|stem| dir.join(stem)).filter(|p| p.is_file()) {
        return Some(path);
    }
    let mut files = std::fs::read_dir(&dir).ok()?.flatten().map(|e| e.path()).filter(|p| p.is_file());
    match (files.next(), files.next()) {
        (Some(only), None) => Some(only),
        _ => None,
    }
}

/// The emulator to use for `platform`: among the library's emulators for
/// that system, a favourite first, then the one used most recently.
pub fn pick_emulator<'a>(games: &'a [Game], platform: &str) -> Option<&'a Game> {
    games
        .iter()
        .filter(|g| g.kind == "emulator")
        .filter(|g| g.emu_platform.as_deref().is_some_and(|p| p.eq_ignore_ascii_case(platform)))
        .max_by_key(|g| (g.favorite, g.last_played.unwrap_or(0)))
}

/// How the emulator is started for one ROM.
#[derive(Debug, PartialEq)]
pub enum Start {
    /// Run the program with these arguments.
    Program { program: String, args: Vec<String> },
    /// Run this line through `sh -c` (the emulator is a command such as
    /// `flatpak run …` from a .desktop entry, not a file).
    Shell(String),
}

/// The command for `rom` in `emulator`: the emulator, its own extra
/// arguments (Advanced, on the emulator), the ROM, then the ROM's extra
/// arguments. An emulator that wants a switch before the ROM (Dolphin's
/// `-e`) gets it as its own last extra argument.
pub fn start_command(emulator: &Game, emulator_is_file: bool, rom_path: &str, rom_args: &str) -> Start {
    let emu_args = emulator.launch_args.as_deref().unwrap_or("").trim();
    let rom_args = rom_args.trim();
    if emulator_is_file {
        let mut args: Vec<String> = emu_args.split_whitespace().map(String::from).collect();
        args.push(rom_path.to_string());
        args.extend(rom_args.split_whitespace().map(String::from));
        return Start::Program { program: emulator.executable_path.clone(), args };
    }
    let mut line = emulator.executable_path.clone();
    if !emu_args.is_empty() {
        line.push(' ');
        line.push_str(emu_args);
    }
    // Single quotes keep spaces and `$` in the path as they are.
    line.push_str(&format!(" '{}'", rom_path.replace('\'', "'\\''")));
    if !rom_args.is_empty() {
        line.push(' ');
        line.push_str(rom_args);
    }
    Start::Shell(line)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn game(name: &str, kind: &str, platform: Option<&str>) -> Game {
        Game {
            id: name.into(),
            name: name.into(),
            executable_path: format!("/emu/{}", name),
            cover_url: None,
            background_url: None,
            screenshots: Vec::new(),
            description: None,
            genres: Vec::new(),
            release_year: None,
            metacritic: None,
            youtube_video_id: None,
            youtube_search_query: None,
            platform: None,
            kind: kind.into(),
            emu_platform: platform.map(String::from),
            icon: None,
            launch_args: None,
            favorite: false,
            folder: None,
            tags: Vec::new(),
            added_at: 0,
            last_played: None,
            play_count: 0,
        }
    }

    #[test]
    fn finds_the_program_inside_an_app_bundle() {
        let root = std::env::temp_dir().join(format!("arc-bundle-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let make = |name: &str, files: &[&str], plist: Option<&str>| {
            let bundle = root.join(name);
            std::fs::create_dir_all(bundle.join("Contents/MacOS")).unwrap();
            for f in files {
                std::fs::write(bundle.join("Contents/MacOS").join(f), b"x").unwrap();
            }
            if let Some(p) = plist {
                std::fs::write(bundle.join("Contents/Info.plist"), p).unwrap();
            }
            bundle
        };
        // Named by Info.plist, even when the bundle is called something else.
        let b = make("PCSX2-v2.4.0.app", &["PCSX2", "helper"],
            Some("<plist><dict>\n<key>CFBundleExecutable</key>\n\t<string>PCSX2</string>\n</dict></plist>"));
        assert_eq!(bundle_executable(&b), Some(b.join("Contents/MacOS/PCSX2")));
        // No readable plist: the file named like the bundle, else the only file.
        let b = make("Dolphin.app", &["Dolphin", "other"], Some("bplist00\u{1}\u{2}"));
        assert_eq!(bundle_executable(&b), Some(b.join("Contents/MacOS/Dolphin")));
        let b = make("Some Emu.app", &["emu-bin"], None);
        assert_eq!(bundle_executable(&b), Some(b.join("Contents/MacOS/emu-bin")));
        // Nothing to choose by, and not a bundle at all.
        let b = make("Two.app", &["a", "b"], None);
        assert_eq!(bundle_executable(&b), None);
        assert_eq!(bundle_executable(&root), None);
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn picks_an_emulator_of_the_same_system() {
        let mut yuzu = game("yuzu", "emulator", Some("Nintendo Switch"));
        let mut ryujinx = game("ryujinx", "emulator", Some("Nintendo Switch"));
        let dolphin = game("dolphin", "emulator", Some("GameCube"));
        let zelda = game("zelda", "rom", Some("Nintendo Switch"));
        let all = |a: &Game, b: &Game| vec![dolphin.clone(), zelda.clone(), a.clone(), b.clone()];

        assert_eq!(pick_emulator(&all(&yuzu, &ryujinx), "PlayStation 2").map(|g| g.name.as_str()), None);
        assert_eq!(pick_emulator(&all(&yuzu, &ryujinx), "gamecube").map(|g| g.name.as_str()), Some("dolphin"));
        // A ROM of the same system is not an emulator.
        assert!(pick_emulator(&[zelda.clone()], "Nintendo Switch").is_none());

        // Between two: the one used last, unless another is a favourite.
        ryujinx.last_played = Some(200);
        yuzu.last_played = Some(100);
        assert_eq!(pick_emulator(&all(&yuzu, &ryujinx), "Nintendo Switch").unwrap().name, "ryujinx");
        yuzu.favorite = true;
        assert_eq!(pick_emulator(&all(&yuzu, &ryujinx), "Nintendo Switch").unwrap().name, "yuzu");
    }

    #[test]
    fn builds_the_command() {
        let mut emu = game("Ryujinx.exe", "emulator", Some("Nintendo Switch"));
        assert_eq!(
            start_command(&emu, true, "D:\\Roms\\Mario Kart 8.nsp", ""),
            Start::Program { program: "/emu/Ryujinx.exe".into(), args: vec!["D:\\Roms\\Mario Kart 8.nsp".into()] }
        );
        emu.launch_args = Some(" --fullscreen ".into());
        assert_eq!(
            start_command(&emu, true, "/roms/a b.xci", "--x 1"),
            Start::Program {
                program: "/emu/Ryujinx.exe".into(),
                args: vec!["--fullscreen".into(), "/roms/a b.xci".into(), "--x".into(), "1".into()]
            }
        );

        let mut flatpak = game("x", "emulator", Some("Nintendo Switch"));
        flatpak.executable_path = "flatpak run org.ryujinx.Ryujinx".into();
        assert_eq!(
            start_command(&flatpak, false, "/roms/it's $5.nsp", ""),
            Start::Shell("flatpak run org.ryujinx.Ryujinx '/roms/it'\\''s $5.nsp'".into())
        );
    }
}
