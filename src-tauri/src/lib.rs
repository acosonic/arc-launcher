mod browse;
mod commands;
mod emulate;
mod metadata;
mod platform;
mod scan;
mod store;
mod themes;

use commands::*;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init());
    #[cfg(target_os = "android")]
    let builder = builder.plugin(tauri_plugin_arc_android::init());
    builder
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
            platform_info,
            storage_access,
            request_storage_access,
            list_folders,
            list_installed_apps,
            add_installed_apps,
            refresh_installed_apps,
            get_themes,
            set_theme,
            open_themes_folder,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
