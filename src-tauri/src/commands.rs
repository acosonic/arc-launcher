use serde::Serialize;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};
#[cfg(desktop)]
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

use crate::browse::{self, FolderListing};
use crate::emulate::{self, Start};
use crate::metadata::{build_app_game, build_game, APP_SCHEME};
use crate::scan::{self, ScanResult};
use crate::store::{self, ApiKeys, Game};
use crate::themes::{self, Theme};

#[derive(Serialize)]
pub struct GameResult {
    pub success: bool,
    pub game: Option<Game>,
    pub error: Option<String>,
}

/// Reads a Windows Internet Shortcut (.url) and returns the URL= value.
/// Used both when adding a game (so we store the URI, not the .url path)
/// and as a launch-time fallback in case a .url slipped into an older library.
fn read_url_shortcut(path: &str) -> Option<String> {
    let text = std::fs::read_to_string(path).ok()?;
    for line in text.lines() {
        if let Some(url) = line.trim().strip_prefix("URL=") {
            let url = url.trim().to_string();
            if !url.is_empty() {
                return Some(url);
            }
        }
    }
    None
}

/// If `path` is a Windows .url shortcut, resolve it to its URL= target.
/// Otherwise return the path unchanged.
fn resolve_shortcut(path: &str) -> String {
    if path.to_ascii_lowercase().ends_with(".url") {
        if let Some(url) = read_url_shortcut(path) {
            return url;
        }
    }
    path.to_string()
}

/// Starts a game: a real executable is spawned directly; a launch command
/// from a .desktop entry (which may carry arguments) runs through the shell;
/// ROMs, .lnk and .app are handed to the program the OS associates with them.
/// Builds a `sh -c` line for a launch command plus optional extra args.
/// The path is quoted when it is a real file (e.g. a ROM that may contain
/// spaces), but left bare when it is already a command (a .desktop Exec).
fn shell_line(path: &str, args: &str, quote_path: bool) -> String {
    let head = if quote_path { format!("\"{}\"", path) } else { path.to_string() };
    if args.is_empty() {
        head
    } else {
        format!("{} {}", head, args)
    }
}

fn launch_path(app: &AppHandle, kind: &str, path: &str, args: &str) -> bool {
    let args = args.trim();

    // URI schemes (steam://, epic://, https://, etc.) go straight to the OS.
    if path.contains("://") {
        return app.opener().open_url(path, None::<&str>).is_ok();
    }

    // .url shortcuts that survived into the library are resolved on the fly.
    if path.to_ascii_lowercase().ends_with(".url") {
        if let Some(url) = read_url_shortcut(path) {
            return app.opener().open_url(&url, None::<&str>).is_ok();
        }
    }

    if kind != "rom" {
        if std::path::Path::new(path).exists() {
            let mut cmd = std::process::Command::new(path);
            if !args.is_empty() {
                cmd.args(args.split_whitespace());
            }
            if cmd.spawn().is_ok() {
                return true;
            }
        } else if cfg!(unix) {
            // A launch command (e.g. from a .desktop entry) plus any extra args.
            let line = shell_line(path, args, false);
            if std::process::Command::new("sh").arg("-c").arg(&line).spawn().is_ok() {
                return true;
            }
        }
    }
    // ROMs with extra args: start the ROM file through the shell with those
    // args; otherwise hand the ROM to the program the OS associates with it.
    if kind == "rom" && !args.is_empty() && cfg!(unix) {
        let line = shell_line(path, args, true);
        if std::process::Command::new("sh").arg("-c").arg(&line).spawn().is_ok() {
            return true;
        }
    }
    app.opener().open_path(path, None::<&str>).is_ok()
}

#[cfg(test)]
mod tests {
    use super::shell_line;

    #[test]
    fn builds_launch_lines() {
        // No args: just the command.
        assert_eq!(shell_line("supertuxkart", "", false), "supertuxkart");
        // Native command + args, path left bare.
        assert_eq!(
            shell_line("supertuxkart", "--fullscreen --no-vsync", false),
            "supertuxkart --fullscreen --no-vsync"
        );
        // ROM path is quoted (may contain spaces) and carries the args.
        assert_eq!(
            shell_line("/roms/Final Fantasy VII.iso", "--flag", true),
            "\"/roms/Final Fantasy VII.iso\" --flag"
        );
        // Quoted path, no args.
        assert_eq!(shell_line("/roms/x.iso", "", true), "\"/roms/x.iso\"");
    }
}

#[tauri::command]
pub async fn get_games(app: AppHandle) -> Vec<Game> {
    store::get_games(&app)
}

#[tauri::command]
pub async fn add_game(app: AppHandle, path: String) -> GameResult {
    // Resolve .url shortcuts to their target URI before dedup and storage.
    let path = resolve_shortcut(&path);
    let lower = path.to_lowercase();
    let dup = store::get_games(&app)
        .into_iter()
        .any(|g| g.executable_path.to_lowercase() == lower);
    if dup {
        return GameResult { success: false, game: None, error: Some("already in library".into()) };
    }
    let keys = store::get_api_keys(&app);
    let game = build_game(path, &keys).await;
    store::save_game(&app, game.clone());
    GameResult { success: true, game: Some(game), error: None }
}

/// Whether a game was started and, when not, what to tell the user.
#[derive(Serialize)]
pub struct LaunchResult {
    pub started: bool,
    pub message: Option<String>,
    /// The game with its new play count, when it was started.
    pub game: Option<Game>,
}

impl LaunchResult {
    fn ok(game: Game) -> Self {
        LaunchResult { started: true, message: None, game: Some(game) }
    }
    fn failed(message: impl Into<String>) -> Self {
        LaunchResult { started: false, message: Some(message.into()), game: None }
    }
}

fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as i64
}

/// Starts `emulator` with the ROM. The emulator runs from its own folder,
/// as it does when started by hand.
fn run_in_emulator(emulator: &Game, rom_path: &str, rom_args: &str) -> bool {
    // Strip the \\?\ extended-length prefix that Windows canonicalize() adds;
    // most emulators reject it and report "application not found".
    let rom_path = rom_path.strip_prefix(r"\\?\").unwrap_or(rom_path);
    let program = std::path::Path::new(&emulator.executable_path);
    match emulate::start_command(emulator, program.exists(), rom_path, rom_args) {
        Start::Program { program: exe, args } => {
            // A macOS bundle is a folder: the program to run is inside it.
            let inner = if program.is_dir() { emulate::bundle_executable(program) } else { None };
            let mut cmd = std::process::Command::new(inner.as_deref().unwrap_or(std::path::Path::new(&exe)));
            cmd.args(args);
            if let Some(dir) = program.parent().filter(|d| d.is_dir()) {
                cmd.current_dir(dir);
            }
            cmd.spawn().is_ok()
        }
        Start::Shell(line) => cfg!(unix) && std::process::Command::new("sh").arg("-c").arg(&line).spawn().is_ok(),
    }
}

#[cfg(all(test, unix))]
mod emulator_tests {
    use super::*;
    use std::os::unix::fs::PermissionsExt;

    /// Runs a stand-in emulator for real and checks what it was given.
    #[test]
    fn starts_the_emulator_with_the_rom_from_its_own_folder() {
        let dir = std::env::temp_dir().join(format!("arc-emu-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(dir.join("emu dir")).unwrap();
        let exe = dir.join("emu dir").join("ryujinx");
        let out = dir.join("out.txt");
        std::fs::write(&exe, format!("#!/bin/sh\n{{ pwd; for a in \"$@\"; do echo \"$a\"; done; }} > '{}'\n", out.display())).unwrap();
        std::fs::set_permissions(&exe, std::fs::Permissions::from_mode(0o755)).unwrap();

        let emulator = Game {
            id: "e".into(), name: "Ryujinx".into(), executable_path: exe.to_string_lossy().into_owned(),
            cover_url: None, background_url: None, screenshots: Vec::new(), description: None,
            genres: Vec::new(), release_year: None, metacritic: None, youtube_video_id: None,
            youtube_search_query: None, platform: None, kind: "emulator".into(),
            emu_platform: Some("Nintendo Switch".into()), icon: None,
            launch_args: Some("--fullscreen".into()), favorite: false, folder: None,
            tags: Vec::new(), added_at: 0, last_played: None, play_count: 0,
        };
        assert!(run_in_emulator(&emulator, "/roms/Mario Kart 8.nsp", ""));

        let mut text = String::new();
        for _ in 0..100 {
            text = std::fs::read_to_string(&out).unwrap_or_default();
            if text.lines().count() >= 3 { break; }
            std::thread::sleep(std::time::Duration::from_millis(30));
        }
        let lines: Vec<&str> = text.lines().collect();
        assert_eq!(lines.len(), 3, "output: {text:?}");
        assert!(lines[0].ends_with("emu dir"), "ran in {}", lines[0]);
        assert_eq!(&lines[1..], ["--fullscreen", "/roms/Mario Kart 8.nsp"]);
        let _ = std::fs::remove_dir_all(&dir);
    }
}

#[tauri::command]
pub async fn launch_game(app: AppHandle, id: String) -> LaunchResult {
    let Some(mut game) = store::get_game(&app, &id) else {
        return LaunchResult::failed("This game is no longer in the library.");
    };
    let path = game.executable_path.clone();
    let args = game.launch_args.clone().unwrap_or_default();

    if let Some(package) = path.strip_prefix(APP_SCHEME) {
        // An installed Android app.
        if !start_app(&app, package) {
            return LaunchResult::failed(format!("Could not start {}. Is it still installed?", game.name));
        }
    } else if cfg!(mobile) {
        return LaunchResult::failed("Starting ROMs on this device is not available yet.");
    } else if let Some(system) = game.emu_platform.clone().filter(|_| game.kind == "rom") {
        // A ROM runs in an emulator of its system from the library.
        let games = store::get_games(&app);
        let Some(emulator) = emulate::pick_emulator(&games, &system) else {
            return LaunchResult::failed(format!(
                "No {system} emulator in the library. Add one (Scan finds emulators, or drop its program on the window) and Play will start this game in it."
            ));
        };
        if !run_in_emulator(emulator, &path, &args) {
            return LaunchResult::failed(format!("Could not start {} ({}).", emulator.name, emulator.executable_path));
        }
        let mut used = emulator.clone();
        used.last_played = Some(now_ms());
        store::save_game(&app, used);
    } else if !launch_path(&app, &game.kind, &path, &args) {
        return LaunchResult::failed(format!("Could not start {}.", game.name));
    }

    game.played(now_ms());
    store::save_game(&app, game.clone());
    LaunchResult::ok(game)
}

#[tauri::command]
pub async fn delete_game(app: AppHandle, id: String) -> bool {
    store::delete_game(&app, &id);
    true
}

#[tauri::command]
pub async fn refetch_metadata(app: AppHandle, id: String) -> GameResult {
    let Some(game) = store::get_game(&app, &id) else {
        return GameResult { success: false, game: None, error: Some("Game not found".into()) };
    };
    let keys = store::get_api_keys(&app);
    let updated = match game.executable_path.strip_prefix(APP_SCHEME) {
        Some(package) => build_app_game(package, &game.name, game.icon.clone(), &keys, true).await,
        None => build_game(game.executable_path.clone(), &keys).await,
    };
    let updated = Game {
        id: game.id,
        added_at: game.added_at,
        last_played: game.last_played,
        play_count: game.play_count,
        launch_args: game.launch_args,
        favorite: game.favorite,
        folder: game.folder,
        tags: game.tags,
        ..updated
    };
    store::save_game(&app, updated.clone());
    GameResult { success: true, game: Some(updated), error: None }
}

/// Sets per-game extra launch arguments (empty string clears them).
#[tauri::command]
pub async fn set_launch_args(app: AppHandle, id: String, args: String) -> GameResult {
    let Some(mut game) = store::get_game(&app, &id) else {
        return GameResult { success: false, game: None, error: Some("Game not found".into()) };
    };
    let trimmed = args.trim();
    game.launch_args = if trimmed.is_empty() { None } else { Some(trimmed.to_string()) };
    store::save_game(&app, game.clone());
    GameResult { success: true, game: Some(game), error: None }
}

#[tauri::command]
pub async fn set_favorite(app: AppHandle, id: String, favorite: bool) -> GameResult {
    let Some(mut game) = store::get_game(&app, &id) else {
        return GameResult { success: false, game: None, error: Some("Game not found".into()) };
    };
    game.favorite = favorite;
    store::save_game(&app, game.clone());
    GameResult { success: true, game: Some(game), error: None }
}

/// Sets the folder (empty or missing = none) and the tags of a game.
#[tauri::command]
pub async fn set_organization(app: AppHandle, id: String, folder: Option<String>, tags: Vec<String>) -> GameResult {
    let Some(mut game) = store::get_game(&app, &id) else {
        return GameResult { success: false, game: None, error: Some("Game not found".into()) };
    };
    game.folder = folder.as_deref().and_then(clean_label);
    game.tags = clean_tags(tags);
    store::save_game(&app, game.clone());
    GameResult { success: true, game: Some(game), error: None }
}

const MAX_LABEL_LEN: usize = 48;
const MAX_TAGS: usize = 30;

/// A folder or tag name: single-spaced, trimmed, not overly long; `None` when empty.
fn clean_label(raw: &str) -> Option<String> {
    let s: String = raw.split_whitespace().collect::<Vec<_>>().join(" ");
    let s: String = s.chars().take(MAX_LABEL_LEN).collect();
    let s = s.trim().to_string();
    (!s.is_empty()).then_some(s)
}

/// Cleans tags and drops repeats, ignoring case; the first spelling wins.
fn clean_tags(raw: Vec<String>) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for tag in raw.iter().filter_map(|t| clean_label(t)) {
        if out.len() < MAX_TAGS && !out.iter().any(|t| t.to_lowercase() == tag.to_lowercase()) {
            out.push(tag);
        }
    }
    out
}

#[cfg(test)]
mod organize_tests {
    use super::*;

    #[test]
    fn cleans_labels_and_tags() {
        assert_eq!(clean_label("  Couch   co-op \t"), Some("Couch co-op".into()));
        assert_eq!(clean_label("   "), None);
        assert_eq!(clean_label(&"x".repeat(100)).unwrap().chars().count(), MAX_LABEL_LEN);
        let tags = vec!["RPG".into(), " rpg ".into(), "".into(), "Co-op".into(), "RPG".into()];
        assert_eq!(clean_tags(tags), ["RPG", "Co-op"]);
        assert_eq!(clean_tags((0..50).map(|i| format!("t{i}")).collect()).len(), MAX_TAGS);
    }
}

#[tauri::command]
pub async fn get_api_keys(app: AppHandle) -> ApiKeys {
    store::get_api_keys(&app)
}

#[tauri::command]
pub async fn save_api_keys(app: AppHandle, keys: ApiKeys) -> bool {
    store::save_api_keys(&app, keys);
    true
}

/// Looks for games in `path`, or in the usual places on the whole system
/// when no folder is given. Files already in the library are left out.
#[tauri::command]
pub async fn scan_for_games(app: AppHandle, path: Option<String>) -> Result<ScanResult, String> {
    let roots = match path.as_deref().map(str::trim).filter(|p| !p.is_empty()) {
        Some(p) => {
            let dir = PathBuf::from(p);
            if !dir.is_dir() {
                return Err(format!("Not a folder: {}", p));
            }
            vec![dir]
        }
        None => system_roots(&app),
    };
    let known = store::get_games(&app)
        .into_iter()
        .map(|g| g.executable_path)
        .collect();
    // Installed-app (.desktop) detection only makes sense for a whole-system scan.
    let include_desktop = path.is_none() && !cfg!(windows) && !cfg!(mobile);
    let home = app.path().home_dir().ok();
    tauri::async_runtime::spawn_blocking(move || scan::scan(roots, known, include_desktop, home))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn cancel_scan() {
    scan::cancel();
}

/// The system's folder dialog. Not available on mobile, where the app shows
/// its own picker built on `list_folders`.
#[tauri::command]
pub async fn pick_folder(app: AppHandle) -> Option<String> {
    #[cfg(desktop)]
    {
        app.dialog().file().blocking_pick_folder().map(|p| p.to_string())
    }
    #[cfg(mobile)]
    {
        let _ = app;
        None
    }
}

/// An app installed on the device that could be added to the library.
#[derive(Serialize, Clone)]
pub struct InstalledApp {
    pub package: String,
    pub label: String,
    /// Marked as a game by its developer.
    pub game: bool,
    /// Came with the device.
    pub system: bool,
    pub in_library: bool,
}

#[derive(serde::Deserialize)]
pub struct AppChoice {
    pub package: String,
    pub label: String,
}

/// (package, label, game, system) for every app with a home-screen icon.
#[cfg(target_os = "android")]
fn device_apps(app: &AppHandle) -> Result<Vec<(String, String, bool, bool)>, String> {
    use tauri_plugin_arc_android::AndroidExt;
    Ok(app.android().list_apps()?.into_iter().map(|a| (a.package_name, a.label, a.game, a.system)).collect())
}

#[cfg(target_os = "android")]
fn app_icon(app: &AppHandle, package: &str) -> Option<String> {
    use tauri_plugin_arc_android::AndroidExt;
    app.android().app_icon(package)
}

#[cfg(target_os = "android")]
fn start_app(app: &AppHandle, package: &str) -> bool {
    use tauri_plugin_arc_android::AndroidExt;
    app.android().launch_app(package).is_ok()
}

/// Off Android there are no such apps; a simulated phone gets a few
/// made-up ones to show the interface.
#[cfg(not(target_os = "android"))]
fn device_apps(_app: &AppHandle) -> Result<Vec<(String, String, bool, bool)>, String> {
    if simulated_mobile().is_none() {
        return Ok(Vec::new());
    }
    Ok([
        ("org.example.kart", "Example Kart", true, false),
        ("org.example.blocks", "Block Puzzle", true, false),
        ("org.example.notes", "Notes", false, false),
        ("org.example.camera", "Camera", false, true),
    ]
    .into_iter()
    .map(|(p, l, g, s)| (p.to_string(), l.to_string(), g, s))
    .collect())
}

#[cfg(not(target_os = "android"))]
fn app_icon(_app: &AppHandle, _package: &str) -> Option<String> {
    None
}

#[cfg(not(target_os = "android"))]
fn start_app(_app: &AppHandle, _package: &str) -> bool {
    false
}

/// Apps installed on the device, games first, each list sorted by name.
#[tauri::command]
pub async fn list_installed_apps(app: AppHandle) -> Result<Vec<InstalledApp>, String> {
    let known: std::collections::HashSet<String> =
        store::get_games(&app).into_iter().map(|g| g.executable_path).collect();
    let mut apps: Vec<InstalledApp> = device_apps(&app)?
        .into_iter()
        .map(|(package, label, game, system)| InstalledApp {
            in_library: known.contains(&format!("{}{}", APP_SCHEME, package)),
            package,
            label,
            game,
            system,
        })
        .collect();
    apps.sort_by(|a, b| b.game.cmp(&a.game).then(a.label.to_lowercase().cmp(&b.label.to_lowercase())));
    Ok(apps)
}

/// Adds installed apps to the library with the name and icon they have on
/// the device. Nothing is looked up online here; Refresh on a game does that.
#[tauri::command]
pub async fn add_installed_apps(app: AppHandle, apps: Vec<AppChoice>) -> Vec<Game> {
    let keys = store::get_api_keys(&app);
    let known: std::collections::HashSet<String> =
        store::get_games(&app).into_iter().map(|g| g.executable_path).collect();
    let wanted: Vec<AppChoice> = apps
        .into_iter()
        .filter(|c| !known.contains(&format!("{}{}", APP_SCHEME, c.package)))
        .collect();
    // Each app's store page is fetched; a few at a time keeps a long list quick.
    let mut added = Vec::new();
    for batch in wanted.chunks(6) {
        let mut tasks = tokio::task::JoinSet::new();
        for (i, choice) in batch.iter().enumerate() {
            let icon = app_icon(&app, &choice.package);
            let (package, label, keys) = (choice.package.clone(), choice.label.clone(), keys.clone());
            tasks.spawn(async move { (i, build_app_game(&package, &label, icon, &keys, false).await) });
        }
        let mut games: Vec<(usize, Game)> = Vec::new();
        while let Some(done) = tasks.join_next().await {
            if let Ok(pair) = done {
                games.push(pair);
            }
        }
        games.sort_by_key(|(i, _)| *i);
        for (_, game) in games {
            store::save_game(&app, game.clone());
            added.push(game);
        }
    }
    added
}

/// Fetches the details of every Android game in the library again (name
/// and icon from the device, the rest from Google Play), keeping what the
/// user set. Returns how many were updated.
#[tauri::command]
pub async fn refresh_installed_apps(app: AppHandle) -> usize {
    let keys = store::get_api_keys(&app);
    let games: Vec<Game> = store::get_games(&app)
        .into_iter()
        .filter(|g| g.executable_path.starts_with(APP_SCHEME))
        .collect();
    let mut updated = 0;
    for batch in games.chunks(6) {
        let mut tasks = tokio::task::JoinSet::new();
        for game in batch.iter().cloned() {
            let package = game.executable_path[APP_SCHEME.len()..].to_string();
            let icon = app_icon(&app, &package).or_else(|| game.icon.clone());
            let keys = keys.clone();
            tasks.spawn(async move {
                let fresh = build_app_game(&package, &game.name, icon, &keys, false).await;
                Game {
                    id: game.id,
                    added_at: game.added_at,
                    last_played: game.last_played,
                    play_count: game.play_count,
                    launch_args: game.launch_args,
                    favorite: game.favorite,
                    folder: game.folder,
                    tags: game.tags,
                    ..fresh
                }
            });
        }
        while let Some(done) = tasks.join_next().await {
            if let Ok(game) = done {
                store::save_game(&app, game);
                updated += 1;
            }
        }
    }
    updated
}

/// What this build can do, so the interface offers only that.
#[derive(Serialize)]
pub struct PlatformInfo {
    /// "linux", "windows", "macos", "android" or "ios".
    pub os: &'static str,
    pub mobile: bool,
    /// False where starting a game is not built yet.
    pub can_launch: bool,
    /// False where the app must show its own folder picker.
    pub folder_dialog: bool,
    /// True where apps installed on the device can be added as games.
    pub installed_apps: bool,
}

/// For working on the phone interface from a desktop: a debug build started
/// with `ARC_SIMULATE_MOBILE` set says it is a phone (no launching, the
/// in-app folder picker). With the value `denied` it also starts without
/// access to storage, to show the screen that asks for it.
fn simulated_mobile() -> Option<String> {
    if !cfg!(debug_assertions) {
        return None;
    }
    std::env::var("ARC_SIMULATE_MOBILE").ok()
}

#[tauri::command]
pub fn platform_info() -> PlatformInfo {
    let phone = cfg!(mobile) || simulated_mobile().is_some();
    PlatformInfo {
        os: std::env::consts::OS,
        mobile: phone,
        can_launch: !phone,
        folder_dialog: !phone,
        installed_apps: cfg!(target_os = "android") || simulated_mobile().is_some(),
    }
}

/// Whether games on shared storage can be read, and where that storage is.
#[derive(Serialize, Default)]
pub struct StorageAccess {
    pub granted: bool,
    /// Storage volumes to browse and scan (Android). Empty elsewhere.
    pub roots: Vec<String>,
    pub error: Option<String>,
}

#[cfg(target_os = "android")]
fn storage(app: &AppHandle, request: bool) -> StorageAccess {
    use tauri_plugin_arc_android::AndroidExt;
    let android = app.android();
    let state = if request { android.request_storage_access() } else { android.storage_state() };
    match state {
        Ok(s) => StorageAccess { granted: s.granted, roots: s.roots, error: None },
        Err(e) => StorageAccess { granted: false, roots: Vec::new(), error: Some(e) },
    }
}

/// Everywhere but Android, files are read with the user's own rights and
/// there is nothing to ask for.
#[cfg(not(target_os = "android"))]
fn storage(app: &AppHandle, request: bool) -> StorageAccess {
    use std::sync::atomic::{AtomicBool, Ordering};
    static ASKED: AtomicBool = AtomicBool::new(false);
    let Some(mode) = simulated_mobile() else {
        return StorageAccess { granted: true, roots: Vec::new(), error: None };
    };
    // Simulated phone: the home folder stands in for internal storage.
    if request {
        ASKED.store(true, Ordering::Relaxed);
    }
    let home = app.path().home_dir().ok().map(|h| h.to_string_lossy().into_owned());
    StorageAccess {
        granted: mode != "denied" || ASKED.load(Ordering::Relaxed),
        roots: home.into_iter().collect(),
        error: None,
    }
}

#[tauri::command]
pub async fn storage_access(app: AppHandle) -> StorageAccess {
    storage(&app, false)
}

/// Asks the user for access to shared storage. On Android 11 and later this
/// opens a settings screen and returns at once: call `storage_access` again
/// when the app is back in front.
#[tauri::command]
pub async fn request_storage_access(app: AppHandle) -> StorageAccess {
    storage(&app, true)
}

/// Where a scan of "everything" looks.
fn system_roots(app: &AppHandle) -> Vec<PathBuf> {
    if cfg!(target_os = "android") || simulated_mobile().is_some() {
        return storage(app, false).roots.into_iter().map(PathBuf::from).collect();
    }
    scan::system_roots(app.path().home_dir().ok())
}

#[tauri::command]
pub async fn list_folders(path: String) -> Result<FolderListing, String> {
    tauri::async_runtime::spawn_blocking(move || browse::list(&path))
        .await
        .map_err(|e| e.to_string())?
}

#[derive(Serialize)]
pub struct ThemeState {
    pub themes: Vec<Theme>,
    /// Selected theme id; `None` is the built-in look.
    pub active: Option<String>,
    pub folder: String,
}

/// Every theme in the themes folder, re-read from disk on each call so that
/// edits show up without a restart.
#[tauri::command]
pub async fn get_themes(app: AppHandle) -> ThemeState {
    ThemeState {
        folder: themes::dir(&app).to_string_lossy().into_owned(),
        themes: themes::list(&app),
        active: store::get_theme(&app),
    }
}

#[tauri::command]
pub async fn set_theme(app: AppHandle, id: Option<String>) -> bool {
    store::set_theme(&app, id.filter(|i| !i.is_empty()));
    true
}

#[tauri::command]
pub async fn open_themes_folder(app: AppHandle) -> bool {
    // On mobile the folder is inside the app's private storage.
    if cfg!(mobile) {
        return false;
    }
    let dir = themes::dir(&app);
    app.opener().open_path(dir.to_string_lossy(), None::<&str>).is_ok()
}
