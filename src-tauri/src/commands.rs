use serde::Serialize;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

use crate::metadata::build_game;
use crate::scan::{self, ScanResult};
use crate::store::{self, ApiKeys, Game};

#[derive(Serialize)]
pub struct GameResult {
    pub success: bool,
    pub game: Option<Game>,
    pub error: Option<String>,
}

/// Starts a game: a real executable is spawned directly; a launch command
/// from a .desktop entry (which may carry arguments) runs through the shell;
/// ROMs, .lnk and .app are handed to the program the OS associates with them.
fn launch_path(app: &AppHandle, kind: &str, path: &str) -> bool {
    if kind != "rom" {
        if std::path::Path::new(path).exists() {
            if std::process::Command::new(path).spawn().is_ok() {
                return true;
            }
        } else if cfg!(unix) {
            if std::process::Command::new("sh").arg("-c").arg(path).spawn().is_ok() {
                return true;
            }
        }
    }
    app.opener().open_path(path, None::<&str>).is_ok()
}

#[tauri::command]
pub async fn get_games(app: AppHandle) -> Vec<Game> {
    store::get_games(&app)
}

#[tauri::command]
pub async fn add_game(app: AppHandle, path: String) -> GameResult {
    let keys = store::get_api_keys(&app);
    let game = build_game(path, &keys).await;
    store::save_game(&app, game.clone());
    GameResult { success: true, game: Some(game), error: None }
}

#[tauri::command]
pub async fn launch_game(app: AppHandle, id: String) -> bool {
    if let Some(mut game) = store::get_game(&app, &id) {
        let path = game.executable_path.clone();
        if !launch_path(&app, &game.kind, &path) {
            return false;
        }
        game.last_played = Some(
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap_or_default()
                .as_millis() as i64,
        );
        store::save_game(&app, game);
        true
    } else {
        false
    }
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
    let updated = build_game(game.executable_path.clone(), &keys).await;
    let updated = Game { id: game.id, added_at: game.added_at, ..updated };
    store::save_game(&app, updated.clone());
    GameResult { success: true, game: Some(updated), error: None }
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
        None => scan::system_roots(app.path().home_dir().ok()),
    };
    let known = store::get_games(&app)
        .into_iter()
        .map(|g| g.executable_path)
        .collect();
    // Installed-app (.desktop) detection only makes sense for a whole-system scan.
    let include_desktop = path.is_none() && !cfg!(windows);
    let home = app.path().home_dir().ok();
    tauri::async_runtime::spawn_blocking(move || scan::scan(roots, known, include_desktop, home))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn cancel_scan() {
    scan::cancel();
}

#[tauri::command]
pub async fn pick_folder(app: AppHandle) -> Option<String> {
    app.dialog()
        .file()
        .blocking_pick_folder()
        .map(|p| p.to_string())
}
