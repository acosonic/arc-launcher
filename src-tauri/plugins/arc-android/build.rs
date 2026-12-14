// The plugin has no commands of its own for the webview: the app's commands
// call it from Rust.
fn main() {
    tauri_plugin::Builder::new(&[]).android_path("android").build();
}
