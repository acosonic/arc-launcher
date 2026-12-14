//! Detects whether a file is a native game, a ROM / disc image for an
//! emulated system, or an emulator itself — and which platform it belongs to.

use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::Path;

pub const KIND_NATIVE: &str = "native";
pub const KIND_ROM: &str = "rom";
pub const KIND_EMULATOR: &str = "emulator";

pub struct Detected {
    pub kind: &'static str,
    pub platform: Option<&'static str>,
}

pub fn ext_of(path: &Path) -> String {
    path.extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase()
}

/// Extensions that belong to exactly one emulated system.
fn rom_platform_by_ext(ext: &str) -> Option<&'static str> {
    Some(match ext {
        "nes" | "fds" | "unf" => "NES",
        "sfc" | "smc" => "SNES",
        "n64" | "z64" | "v64" => "Nintendo 64",
        "gb" => "Game Boy",
        "gbc" => "Game Boy Color",
        "gba" => "Game Boy Advance",
        "nds" => "Nintendo DS",
        "3ds" | "cia" | "cci" => "Nintendo 3DS",
        "gcm" | "gcz" => "GameCube",
        "rvz" | "wia" => "GameCube / Wii",
        "wbfs" => "Wii",
        "wux" | "wud" | "rpx" => "Wii U",
        "nsp" | "xci" | "nsz" => "Nintendo Switch",
        "sms" => "Sega Master System",
        "gg" => "Sega Game Gear",
        "32x" => "Sega 32X",
        "gdi" | "cdi" => "Dreamcast",
        "pce" => "PC Engine",
        "a26" => "Atari 2600",
        "a78" => "Atari 7800",
        "lnx" => "Atari Lynx",
        "ngp" | "ngc" => "Neo Geo Pocket",
        "wsc" => "WonderSwan",
        "cso" | "pbp" => "PSP",
        "vpk" => "PS Vita",
        "xex" => "Xbox 360",
        _ => return None,
    })
}

/// Extensions used by many systems (or by non-games): the platform has to
/// come from the folder name or from the image header.
pub fn is_ambiguous_rom_ext(ext: &str) -> bool {
    matches!(
        ext,
        // "gen"/"smd" collide with LibreOffice help indexes and Valve models,
        // "wad" with Doom data, "md" with Markdown: require a folder hint.
        "iso" | "bin" | "cue" | "chd" | "img" | "zip" | "7z" | "md" | "m3u" | "ccd" | "mdf"
            | "gen" | "smd" | "wad"
    )
}

/// Playlist / cue-sheet files point at a disc but are themselves tiny text,
/// so the ROM size floor must not apply to them.
pub fn is_rom_sheet_ext(ext: &str) -> bool {
    matches!(ext, "cue" | "gdi" | "m3u" | "ccd" | "toc")
}

/// Platform from the name of one of the nearest parent folders
/// (`roms/ps2/Game.iso`, `Emulation/SNES/...`).
fn folder_hint(path: &Path) -> Option<&'static str> {
    for dir in path.ancestors().skip(1).take(4) {
        let Some(name) = dir.file_name().and_then(|n| n.to_str()) else { continue };
        let norm: String = name
            .chars()
            .filter(|c| c.is_ascii_alphanumeric())
            .collect::<String>()
            .to_ascii_lowercase();
        let hit = match norm.as_str() {
            "nes" | "famicom" => "NES",
            "snes" | "sfc" | "superfamicom" | "supernintendo" | "supernes" => "SNES",
            "n64" | "nintendo64" => "Nintendo 64",
            "gb" | "gameboy" => "Game Boy",
            "gbc" | "gameboycolor" => "Game Boy Color",
            "gba" | "gameboyadvance" => "Game Boy Advance",
            "nds" | "ds" | "nintendods" => "Nintendo DS",
            "3ds" | "nintendo3ds" => "Nintendo 3DS",
            "gc" | "ngc" | "gamecube" | "nintendogamecube" => "GameCube",
            "wii" | "nintendowii" => "Wii",
            "wiiu" => "Wii U",
            "switch" | "nintendoswitch" | "nsw" => "Nintendo Switch",
            "psx" | "ps1" | "psone" | "playstation" | "playstation1" => "PlayStation",
            "ps2" | "playstation2" => "PlayStation 2",
            "ps3" | "playstation3" => "PlayStation 3",
            "psp" | "playstationportable" => "PSP",
            "psvita" | "vita" => "PS Vita",
            "genesis" | "megadrive" | "segagenesis" | "segamegadrive" => "Sega Genesis",
            "mastersystem" | "sms" | "segamastersystem" => "Sega Master System",
            "gamegear" | "segagamegear" => "Sega Game Gear",
            "saturn" | "segasaturn" => "Sega Saturn",
            "segacd" | "megacd" => "Sega CD",
            "dreamcast" | "segadreamcast" => "Dreamcast",
            "xbox" => "Xbox",
            "xbox360" => "Xbox 360",
            "mame" | "arcade" | "fbneo" | "fba" | "finalburnneo" => "Arcade",
            "neogeo" => "Neo Geo",
            "pcengine" | "pce" | "turbografx16" | "tg16" => "PC Engine",
            "dos" | "dosbox" | "msdos" => "DOS",
            "amiga" => "Amiga",
            "c64" | "commodore64" => "Commodore 64",
            "3do" => "3DO",
            "atari2600" => "Atari 2600",
            _ => continue,
        };
        return Some(hit);
    }
    None
}

/// Reads the disc image header to tell console ISOs apart.
fn sniff_iso(path: &Path) -> Option<&'static str> {
    let mut f = File::open(path).ok()?;
    let len = f.metadata().ok()?.len();

    let mut head = [0u8; 0x20];
    f.read_exact(&mut head).ok()?;
    if head[0x1c..0x20] == [0xC2, 0x33, 0x9F, 0x3D] {
        return Some("GameCube");
    }
    if head[0x18..0x1c] == [0x5D, 0x1C, 0x9E, 0xA3] {
        return Some("Wii");
    }

    // ISO 9660 primary volume descriptor: system identifier.
    let mut sys = [0u8; 32];
    if f.seek(SeekFrom::Start(0x8008)).is_ok() && f.read_exact(&mut sys).is_ok() {
        if sys.starts_with(b"PSP GAME") {
            return Some("PSP");
        }
        if sys.starts_with(b"PLAYSTATION") {
            // Both PS1 and PS2 discs say "PLAYSTATION"; CD-sized means PS1.
            return Some(if len < 750 * 1024 * 1024 { "PlayStation" } else { "PlayStation 2" });
        }
    }

    let mut xbox = [0u8; 20];
    if f.seek(SeekFrom::Start(0x10000)).is_ok()
        && f.read_exact(&mut xbox).is_ok()
        && &xbox == b"MICROSOFT*XBOX*MEDIA"
    {
        return Some("Xbox");
    }
    None
}

/// Platform of a ROM / disc image, or `None` when the file is not one.
pub fn rom_platform(path: &Path) -> Option<&'static str> {
    let ext = ext_of(path);
    if is_ambiguous_rom_ext(&ext) {
        folder_hint(path).or_else(|| if ext == "iso" { sniff_iso(path) } else { None })
    } else {
        rom_platform_by_ext(&ext)
    }
}

const EMULATORS: &[(&str, &str)] = &[
    ("retroarch", "Multi-system"),
    ("mednafen", "Multi-system"),
    ("bizhawk", "Multi-system"),
    ("emuhawk", "Multi-system"),
    ("dolphin", "GameCube / Wii"),
    ("pcsx2", "PlayStation 2"),
    ("rpcs3", "PlayStation 3"),
    ("shadps4", "PlayStation 4"),
    ("duckstation", "PlayStation"),
    ("epsxe", "PlayStation"),
    ("ppsspp", "PSP"),
    ("vita3k", "PS Vita"),
    ("cemu", "Wii U"),
    ("yuzu", "Nintendo Switch"),
    ("ryujinx", "Nintendo Switch"),
    ("suyu", "Nintendo Switch"),
    ("citra", "Nintendo 3DS"),
    ("lime3ds", "Nintendo 3DS"),
    ("azahar", "Nintendo 3DS"),
    ("desmume", "Nintendo DS"),
    ("melonds", "Nintendo DS"),
    ("mgba", "Game Boy Advance"),
    ("visualboyadvance", "Game Boy Advance"),
    ("vba", "Game Boy Advance"),
    ("snes9x", "SNES"),
    ("bsnes", "SNES"),
    ("zsnes", "SNES"),
    ("project64", "Nintendo 64"),
    ("mupen64", "Nintendo 64"),
    ("simple64", "Nintendo 64"),
    ("fceux", "NES"),
    ("nestopia", "NES"),
    ("mesen", "NES"),
    ("xemu", "Xbox"),
    ("cxbx", "Xbox"),
    ("xenia", "Xbox 360"),
    ("mame", "Arcade"),
    ("fbneo", "Arcade"),
    ("redream", "Dreamcast"),
    ("flycast", "Dreamcast"),
    ("kega", "Sega Genesis"),
    ("scummvm", "ScummVM"),
    ("dosbox", "DOS"),
];

/// Platform emulated by a known emulator executable.
pub fn emulator_platform(path: &Path) -> Option<&'static str> {
    let stem = path.file_stem()?.to_str()?.to_ascii_lowercase();
    EMULATORS
        .iter()
        .find(|(prefix, _)| stem.starts_with(prefix))
        .map(|(_, platform)| *platform)
}

pub fn classify(path: &Path) -> Detected {
    if let Some(p) = rom_platform(path) {
        return Detected { kind: KIND_ROM, platform: Some(p) };
    }
    if let Some(p) = emulator_platform(path) {
        return Detected { kind: KIND_EMULATOR, platform: Some(p) };
    }
    Detected { kind: KIND_NATIVE, platform: None }
}
