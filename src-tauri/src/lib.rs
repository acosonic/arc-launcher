mod commands;
mod metadata;
mod store;

use commands::*;

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            get_games,
            add_game,
            launch_game,
            delete_game,
            refetch_metadata,
            get_api_keys,
            save_api_keys,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
