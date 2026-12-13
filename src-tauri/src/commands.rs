use serde::Serialize;
use tauri::AppHandle;

use crate::metadata::build_game;
use crate::store::{self, ApiKeys, Game};

#[derive(Serialize)]
pub struct GameResult {
    pub success: bool,
    pub game: Option<Game>,
    pub error: Option<String>,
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
        std::process::Command::new(&path).spawn().ok();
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
