//! Walks a folder (or the usual places on the whole system) looking for
//! games: executables, ROMs / disc images and emulators.

use serde::Serialize;
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};

use crate::platform::{self, ext_of, KIND_EMULATOR, KIND_NATIVE, KIND_ROM};

const MAX_CANDIDATES: usize = 5000;
const MAX_DEPTH: usize = 14;
const MIN_EXE_SIZE: u64 = 200 * 1024;
/// A genuine cartridge/disc ROM is always larger than this; the floor keeps
/// tiny look-alikes (LibreOffice `segments.gen`, stray `.bin`) out.
const MIN_ROM_SIZE: u64 = 32 * 1024;

static CANCEL: AtomicBool = AtomicBool::new(false);

pub fn cancel() {
    CANCEL.store(true, Ordering::Relaxed);
}

#[derive(Serialize, Clone)]
pub struct Candidate {
    pub path: String,
    pub name: String,
    pub kind: String,
    pub platform: Option<String>,
    /// Sits in a folder that looks like a game library.
    pub likely: bool,
    pub size: u64,
}

#[derive(Serialize, Default)]
pub struct ScanResult {
    pub candidates: Vec<Candidate>,
    pub dirs_scanned: usize,
    pub truncated: bool,
    pub cancelled: bool,
}

/// Folder names never worth descending into.
fn skip_dir(name: &str) -> bool {
    let n = name.to_ascii_lowercase();
    // Android keeps other apps' private data here; it cannot be read anyway.
    if cfg!(target_os = "android") && n == "android" {
        return true;
    }
    n.starts_with('.')
        || n.starts_with('$')
        || matches!(
            n.as_str(),
            "node_modules"
                | "__pycache__"
                | "site-packages"
                | "windows"
                | "winsxs"
                | "programdata"
                | "appdata"
                | "windowsapps"
                | "common files"
                | "system volume information"
                | "recovery"
                | "compatdata"
                | "shadercache"
                | "steamworks shared"
                | "_commonredist"
                | "redist"
                | "redistributables"
                | "directx"
                | "lost+found"
        )
}

/// Installers, crash handlers and other helpers that ship next to a game.
fn junk_exe(stem: &str) -> bool {
    const JUNK: &[&str] = &[
        "unins", "setup", "install", "wininst", "redist", "vcredist", "vc_redist", "dxsetup", "dxwebsetup",
        "directx", "dotnet", "ndp4", "prereq", "crash", "bugreport", "errorreport", "report",
        "helper", "updater", "update", "patcher", "easyanticheat", "battleye", "beservice",
        "cefprocess", "subprocess", "webhelper", "overlay", "diagnostic", "benchmark", "python",
        "7z", "ffmpeg", "activation", "touchup", "cleanup", "config", "service", "server",
        "editor", "sdk", "tool",
    ];
    JUNK.iter().any(|j| stem.contains(j))
}

fn is_likely_library(path_lower: &str) -> bool {
    const HINTS: &[&str] = &[
        "steamapps", "games", "game", "gog", "epic", "itch", "igre", "igrice", "origin",
        "ubisoft", "riot", "lutris", "heroic", "bottles", "roms", "emulat",
    ];
    HINTS.iter().any(|h| path_lower.contains(h))
}

fn candidate(path: &Path, kind: &str, platform: Option<&str>, size: u64) -> Candidate {
    let raw = path.to_string_lossy();
    // Windows canonicalize() prepends \\?\ for extended-length paths.
    // Strip it: most emulators and launchers reject that prefix as an argument.
    let p = raw.strip_prefix(r"\\?\").unwrap_or(&raw).to_string();
    Candidate {
        name: path
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| p.clone()),
        likely: kind != KIND_NATIVE || is_likely_library(&p.to_lowercase()),
        kind: kind.to_string(),
        platform: platform.map(String::from),
        size,
        path: p,
    }
}

/// Decides whether one file is worth offering to the user.
fn inspect_file(path: &Path, size: u64, dir_has_sheet: bool) -> Option<Candidate> {
    let ext = ext_of(path);

    if matches!(ext.as_str(), "exe" | "appimage" | "x86_64") {
        let stem = path.file_stem()?.to_str()?.to_ascii_lowercase();
        if let Some(p) = platform::emulator_platform(path) {
            return Some(candidate(path, KIND_EMULATOR, Some(p), size));
        }
        if size < MIN_EXE_SIZE || junk_exe(&stem) {
            return None;
        }
        return Some(candidate(path, KIND_NATIVE, None, size));
    }

    // Track data of a disc that already has a .cue / .gdi / .m3u next to it.
    if dir_has_sheet && matches!(ext.as_str(), "bin" | "img" | "raw") {
        return None;
    }
    let p = platform::rom_platform(path)?;
    // Real ROMs are never a kilobyte; sheet files (.cue/.gdi/.m3u) are exempt.
    if !platform::is_rom_sheet_ext(&ext) && size < MIN_ROM_SIZE {
        return None;
    }
    Some(candidate(path, KIND_ROM, Some(p), size))
}

pub fn scan(
    roots: Vec<PathBuf>,
    known: HashSet<String>,
    include_desktop: bool,
    home: Option<PathBuf>,
) -> ScanResult {
    CANCEL.store(false, Ordering::Relaxed);
    let mut out = ScanResult::default();
    let mut seen: HashSet<String> = HashSet::new();
    let mut visited_roots: HashSet<PathBuf> = HashSet::new();
    let mut stack: Vec<(PathBuf, usize)> = Vec::new();

    for root in roots {
        let Ok(real) = fs::canonicalize(&root) else { continue };
        if real.is_dir() && visited_roots.insert(real.clone()) {
            stack.push((real, 0));
        }
    }

    'walk: while let Some((dir, depth)) = stack.pop() {
        if CANCEL.load(Ordering::Relaxed) {
            out.cancelled = true;
            break;
        }
        let Ok(rd) = fs::read_dir(&dir) else { continue };
        out.dirs_scanned += 1;

        let mut files: Vec<(PathBuf, u64)> = Vec::new();
        let mut dir_has_sheet = false;

        for entry in rd.flatten() {
            let Ok(ft) = entry.file_type() else { continue };
            // Symlinks are not followed, so the walk cannot loop.
            if ft.is_symlink() {
                continue;
            }
            let path = entry.path();
            let name = entry.file_name().to_string_lossy().to_string();

            if ft.is_dir() {
                if name.to_ascii_lowercase().ends_with(".app") {
                    // macOS application bundle: the folder is the program.
                    files.push((path, 0));
                } else if depth < MAX_DEPTH && !skip_dir(&name) {
                    stack.push((path, depth + 1));
                }
            } else if ft.is_file() {
                if matches!(ext_of(&path).as_str(), "cue" | "gdi" | "m3u") {
                    dir_has_sheet = true;
                }
                let size = entry.metadata().map(|m| m.len()).unwrap_or(0);
                files.push((path, size));
            }
        }

        for (path, size) in files {
            let found = if path.is_dir() {
                // An application bundle; a known emulator is offered as one.
                Some(match platform::emulator_platform(&path) {
                    Some(p) => candidate(&path, KIND_EMULATOR, Some(p), 0),
                    None => candidate(&path, KIND_NATIVE, None, 0),
                })
            } else {
                inspect_file(&path, size, dir_has_sheet)
            };
            let Some(c) = found else { continue };
            if known.contains(&c.path) || !seen.insert(c.path.clone()) {
                continue;
            }
            out.candidates.push(c);
            if out.candidates.len() >= MAX_CANDIDATES {
                out.truncated = true;
                break 'walk;
            }
        }
    }

    // Installed Linux games register as .desktop entries, not loose exes.
    #[cfg(not(windows))]
    if include_desktop && !out.truncated {
        for c in collect_desktop_games(home.as_deref(), &known, &mut seen) {
            out.candidates.push(c);
        }
    }
    #[cfg(windows)]
    let _ = (include_desktop, home);

    // ROMs first, then emulators, then games from library-like folders.
    let rank = |c: &Candidate| match (c.kind.as_str(), c.likely) {
        (KIND_ROM, _) => 0,
        (KIND_EMULATOR, _) => 1,
        (_, true) => 2,
        _ => 3,
    };
    out.candidates
        .sort_by(|a, b| rank(a).cmp(&rank(b)).then_with(|| a.path.cmp(&b.path)));
    out
}

/// Drops `%f`/`%U`/etc. field codes from a .desktop `Exec` line.
fn strip_field_codes(exec: &str) -> String {
    let mut out = String::new();
    let mut chars = exec.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '%' {
            match chars.peek() {
                Some('%') => { out.push('%'); chars.next(); }
                Some(_) => { chars.next(); } // drop the single code letter
                None => {}
            }
            continue;
        }
        out.push(c);
    }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Reads a .desktop file; returns (display name, launch command) for a game.
#[cfg(not(windows))]
fn parse_desktop(path: &Path) -> Option<(String, String)> {
    let text = fs::read_to_string(path).ok()?;
    let mut in_entry = false;
    let mut name: Option<String> = None;
    let mut exec: Option<String> = None;
    let mut is_game = false;
    let mut hidden = false;

    for line in text.lines() {
        let line = line.trim();
        if line.starts_with('[') {
            in_entry = line == "[Desktop Entry]";
            continue;
        }
        if !in_entry {
            continue;
        }
        let Some((k, v)) = line.split_once('=') else { continue };
        match k.trim() {
            "Type" if !v.trim().eq_ignore_ascii_case("Application") => return None,
            "Name" if name.is_none() => name = Some(v.trim().to_string()),
            "Exec" if exec.is_none() => exec = Some(v.trim().to_string()),
            "Categories" => {
                is_game = v.split(';').any(|c| c.trim().eq_ignore_ascii_case("Game"))
            }
            "NoDisplay" | "Hidden" if v.trim().eq_ignore_ascii_case("true") => hidden = true,
            _ => {}
        }
    }

    if hidden || !is_game {
        return None;
    }
    let exec = strip_field_codes(&exec?);
    if exec.is_empty() {
        return None;
    }
    Some((name?, exec))
}

/// Installed games from the system's .desktop entries (apt, Flatpak, Snap).
#[cfg(not(windows))]
fn collect_desktop_games(
    home: Option<&Path>,
    known: &HashSet<String>,
    seen: &mut HashSet<String>,
) -> Vec<Candidate> {
    let mut dirs: Vec<PathBuf> = [
        "/usr/share/applications",
        "/usr/local/share/applications",
        "/var/lib/flatpak/exports/share/applications",
        "/var/lib/snapd/desktop/applications",
    ]
    .iter()
    .map(PathBuf::from)
    .collect();
    if let Some(h) = home {
        dirs.push(h.join(".local/share/applications"));
        dirs.push(h.join(".local/share/flatpak/exports/share/applications"));
    }

    let mut out = Vec::new();
    for dir in dirs {
        let Ok(rd) = fs::read_dir(&dir) else { continue };
        for entry in rd.flatten() {
            let path = entry.path();
            if ext_of(&path) != "desktop" {
                continue;
            }
            let Some((name, exec)) = parse_desktop(&path) else { continue };
            if known.contains(&exec) || !seen.insert(exec.clone()) {
                continue;
            }
            // A DOS/console emulator launched this way is still an emulator.
            let bin = exec.split_whitespace().next().unwrap_or(&exec);
            let det = platform::classify(Path::new(bin));
            out.push(Candidate {
                name,
                path: exec,
                kind: det.kind.to_string(),
                platform: det.platform.map(String::from),
                likely: true,
                size: 0,
            });
        }
    }
    out
}

/// Places where games usually live, for a scan of the whole system.
pub fn system_roots(home: Option<PathBuf>) -> Vec<PathBuf> {
    let mut roots: Vec<PathBuf> = Vec::new();

    #[cfg(windows)]
    {
        let _ = &home;
        for letter in b'A'..=b'Z' {
            let drive = PathBuf::from(format!("{}:\\", letter as char));
            if drive.is_dir() {
                roots.push(drive);
            }
        }
    }

    #[cfg(not(windows))]
    {
        if let Some(h) = home {
            // Hidden folders are skipped by the walk; these hold game libraries.
            for sub in [
                ".local/share/Steam/steamapps/common",
                ".steam/steam/steamapps/common",
                ".var/app/com.valvesoftware.Steam/data/Steam/steamapps/common",
                ".wine/drive_c",
                ".local/share/lutris",
                ".local/share/bottles",
                "Library/Application Support/Steam/steamapps/common",
            ] {
                roots.push(h.join(sub));
            }
            roots.push(h);
        }
        for p in ["/mnt", "/media", "/run/media", "/opt", "/Applications", "/Volumes"] {
            roots.push(PathBuf::from(p));
        }
    }

    roots
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn touch(path: &Path, bytes: &[u8]) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::File::create(path).unwrap().write_all(bytes).unwrap();
    }

    #[test]
    fn finds_games_roms_and_emulators() {
        let root = std::env::temp_dir().join(format!("arc-scan-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        let big = vec![0u8; MIN_EXE_SIZE as usize + 1];
        let rom = vec![0u8; MIN_ROM_SIZE as usize + 1];

        touch(&root.join("Games/Doom/doom.exe"), &big);
        touch(&root.join("Games/Doom/unins000.exe"), &big);
        touch(&root.join("Games/Doom/tiny.exe"), b"x");
        touch(&root.join("roms/snes/Zelda (USA).sfc"), &rom);
        touch(&root.join("roms/snes/tiny.sfc"), b"x"); // too small to be a ROM
        touch(&root.join("roms/ps2/Game.iso"), &rom);
        touch(&root.join("roms/genesis/Sonic.gen"), &rom); // .gen only via folder hint
        touch(&root.join("stuff/segments.gen"), b"x"); // LibreOffice-style junk
        touch(&root.join("roms/psx/Disc.cue"), b"x"); // sheet file, size-exempt
        touch(&root.join("roms/psx/Disc.bin"), &rom);
        touch(&root.join("stuff/ubuntu.iso"), b"x");
        touch(&root.join("stuff/notes.md"), b"x");
        touch(&root.join("emu/pcsx2-qt.exe"), b"x");
        touch(&root.join(".hidden/secret.exe"), &big);
        touch(&root.join("Games/Old/known.exe"), &big);

        // GameCube magic in the header identifies an ISO without a folder hint.
        let mut gc = rom.clone();
        gc[0x1c..0x20].copy_from_slice(&[0xC2, 0x33, 0x9F, 0x3D]);
        touch(&root.join("stuff/melee.iso"), &gc);

        let real = fs::canonicalize(&root).unwrap();
        let known: HashSet<String> =
            [real.join("Games/Old/known.exe").to_string_lossy().to_string()].into();
        let res = scan(vec![root.clone()], known, false, None);

        let got: Vec<(String, String, Option<String>)> = res
            .candidates
            .iter()
            .map(|c| (c.name.clone(), c.kind.clone(), c.platform.clone()))
            .collect();
        let has = |n: &str, k: &str, p: Option<&str>| {
            got.contains(&(n.to_string(), k.to_string(), p.map(String::from)))
        };

        assert!(has("doom.exe", "native", None), "{got:?}");
        assert!(has("Zelda (USA).sfc", "rom", Some("SNES")), "{got:?}");
        assert!(has("Game.iso", "rom", Some("PlayStation 2")), "{got:?}");
        assert!(has("Disc.cue", "rom", Some("PlayStation")), "{got:?}");
        assert!(has("melee.iso", "rom", Some("GameCube")), "{got:?}");
        assert!(has("Sonic.gen", "rom", Some("Sega Genesis")), "{got:?}");
        assert!(has("pcsx2-qt.exe", "emulator", Some("PlayStation 2")), "{got:?}");
        // Junk that must NOT be picked up.
        let names: Vec<&str> = got.iter().map(|(n, _, _)| n.as_str()).collect();
        for junk in ["segments.gen", "tiny.sfc", "tiny.exe", "unins000.exe",
                     "Disc.bin", "ubuntu.iso", "notes.md", "secret.exe", "known.exe"] {
            assert!(!names.contains(&junk), "{junk} should be excluded: {got:?}");
        }
        assert_eq!(got.len(), 7, "{got:?}");

        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn strips_desktop_field_codes() {
        assert_eq!(strip_field_codes("supertuxkart"), "supertuxkart");
        assert_eq!(strip_field_codes("mgba-qt %f"), "mgba-qt");
        assert_eq!(strip_field_codes("env X=1 /snap/bin/minetest.minetest %F"),
                   "env X=1 /snap/bin/minetest.minetest");
        assert_eq!(strip_field_codes("prog --cache=%c -- %U"), "prog --cache= --");
    }

    #[test]
    fn parses_game_desktop_only() {
        let dir = std::env::temp_dir().join(format!("arc-desk-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let write = |n: &str, body: &str| {
            fs::File::create(dir.join(n)).unwrap().write_all(body.as_bytes()).unwrap();
        };
        write("kart.desktop",
            "[Desktop Entry]\nType=Application\nName=SuperTuxKart\nExec=supertuxkart %U\nCategories=Game;ArcadeGame;\n");
        write("editor.desktop",
            "[Desktop Entry]\nType=Application\nName=Text Editor\nExec=gedit %F\nCategories=Utility;TextEditor;\n");
        write("hidden.desktop",
            "[Desktop Entry]\nType=Application\nName=Secret\nExec=secret\nCategories=Game;\nNoDisplay=true\n");
        write("dos.desktop",
            "[Desktop Entry]\nType=Application\nName=DOSBox\nExec=dosbox\nCategories=Game;Emulator;\n");

        let kart = parse_desktop(&dir.join("kart.desktop"));
        assert_eq!(kart, Some(("SuperTuxKart".into(), "supertuxkart".into())));
        assert_eq!(parse_desktop(&dir.join("editor.desktop")), None, "non-game skipped");
        assert_eq!(parse_desktop(&dir.join("hidden.desktop")), None, "hidden skipped");

        let mut seen = HashSet::new();
        let games = collect_desktop_games(Some(&dir), &HashSet::new(), &mut seen);
        // collect scans system dirs too, so just assert our temp games are absent
        // from being mis-handled: verify dosbox classifies as emulator via parse.
        let dos = parse_desktop(&dir.join("dos.desktop")).unwrap();
        let det = platform::classify(Path::new(dos.1.split_whitespace().next().unwrap()));
        assert_eq!(det.kind, KIND_EMULATOR);
        assert_eq!(det.platform, Some("DOS"));
        let _ = games;

        fs::remove_dir_all(&dir).unwrap();
    }
}
