mod commands;
mod metadata;
mod platform;
mod scan;
mod store;
mod themes;

use commands::*;

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            get_games,
            add_game,
            launch_game,
            delete_game,
            refetch_metadata,
            get_api_keys,
            save_api_keys,
            set_launch_args,
            set_favorite,
            set_organization,
            scan_for_games,
            cancel_scan,
            pick_folder,
            get_themes,
            set_theme,
            open_themes_folder,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
