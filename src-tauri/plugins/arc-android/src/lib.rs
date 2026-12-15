//! Android-only parts of Arc Launcher.
//!
//! Games and ROMs live in shared storage, which an app may read as ordinary
//! files only with "All files access" (Android 11 and later) or the storage
//! permission (Android 10 and earlier). This plugin reports whether the app
//! has that access, asks for it, and lists the storage volumes.
//!
//! The crate is built only for Android; see the app's `Cargo.toml`.

use serde::{Deserialize, Serialize};
use tauri::{
    plugin::{Builder, PluginHandle, TauriPlugin},
    Manager, Runtime,
};

const PLUGIN_IDENTIFIER: &str = "com.acosonic.arc.android";

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct StorageState {
    /// True when shared storage can be read as ordinary files.
    pub granted: bool,
    /// Storage volumes: internal storage first, then SD cards and USB drives.
    #[serde(default)]
    pub roots: Vec<String>,
}

#[derive(Serialize)]
struct NoArgs {}

/// An app that can be started from the home screen.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppInfo {
    #[serde(rename = "packageName")]
    pub package_name: String,
    pub label: String,
    /// Marked as a game by its developer.
    #[serde(default)]
    pub game: bool,
    /// Came with the device.
    #[serde(default)]
    pub system: bool,
}

#[derive(Deserialize)]
struct AppList {
    #[serde(default)]
    apps: Vec<AppInfo>,
}

#[derive(Serialize)]
struct AppArgs<'a> {
    #[serde(rename = "packageName")]
    package_name: &'a str,
}

#[derive(Deserialize)]
struct Icon {
    icon: String,
}

pub struct Android<R: Runtime>(PluginHandle<R>);

impl<R: Runtime> Android<R> {
    pub fn storage_state(&self) -> Result<StorageState, String> {
        self.0
            .run_mobile_plugin("storageState", NoArgs {})
            .map_err(|e| e.to_string())
    }

    /// Opens the system screen (or dialog) where the user grants access.
    /// On Android 11 and later the answer is not known when this returns:
    /// ask `storage_state` again when the app comes back to the foreground.
    pub fn request_storage_access(&self) -> Result<StorageState, String> {
        self.0
            .run_mobile_plugin("requestStorageAccess", NoArgs {})
            .map_err(|e| e.to_string())
    }
}

impl<R: Runtime> Android<R> {
    pub fn list_apps(&self) -> Result<Vec<AppInfo>, String> {
        self.0
            .run_mobile_plugin::<AppList>("listApps", NoArgs {})
            .map(|l| l.apps)
            .map_err(|e| e.to_string())
    }

    /// The app's icon as a PNG data URL.
    pub fn app_icon(&self, package_name: &str) -> Option<String> {
        self.0
            .run_mobile_plugin::<Icon>("appIcon", AppArgs { package_name })
            .ok()
            .map(|i| i.icon)
    }

    pub fn launch_app(&self, package_name: &str) -> Result<(), String> {
        self.0
            .run_mobile_plugin::<serde_json::Value>("launchApp", AppArgs { package_name })
            .map(|_| ())
            .map_err(|e| e.to_string())
    }
}

pub trait AndroidExt<R: Runtime> {
    fn android(&self) -> &Android<R>;
}

impl<R: Runtime, T: Manager<R>> AndroidExt<R> for T {
    fn android(&self) -> &Android<R> {
        self.state::<Android<R>>().inner()
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("arc-android")
        .setup(|app, api| {
            let handle = api.register_android_plugin(PLUGIN_IDENTIFIER, "ArcPlugin")?;
            app.manage(Android(handle));
            Ok(())
        })
        .build()
}
