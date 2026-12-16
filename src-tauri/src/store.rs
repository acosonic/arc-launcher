use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use tauri::Manager;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Game {
    pub id: String,
    pub name: String,
    pub executable_path: String,
    pub cover_url: Option<String>,
    pub background_url: Option<String>,
    pub screenshots: Vec<String>,
    pub description: Option<String>,
    pub genres: Vec<String>,
    pub release_year: Option<i32>,
    pub metacritic: Option<i32>,
    pub youtube_video_id: Option<String>,
    pub youtube_search_query: Option<String>,
    pub platform: Option<String>,
    /// "native", "rom" (runs in an emulator), "emulator" or "android" (an
    /// installed Android app; `executable_path` is `android-app://<package>`).
    #[serde(default = "default_kind")]
    pub kind: String,
    /// Emulated system, for ROMs and emulators.
    #[serde(default)]
    pub emu_platform: Option<String>,
    /// The app's own icon as a data URL (Android apps), shown when there
    /// is no cover art.
    #[serde(default)]
    pub icon: Option<String>,
    /// Extra arguments appended to the launch command (advanced).
    #[serde(default)]
    pub launch_args: Option<String>,
    /// Marked as a favourite by the user.
    #[serde(default)]
    pub favorite: bool,
    /// The user's folder for this game, if any. A game is in at most one.
    #[serde(default)]
    pub folder: Option<String>,
    /// The user's own tags; unlike genres they survive a metadata refresh.
    #[serde(default)]
    pub tags: Vec<String>,
    pub added_at: i64,
    pub last_played: Option<i64>,
    /// How many times Play started this game. Zero in a library saved before
    /// this was counted: earlier plays are not known.
    #[serde(default)]
    pub play_count: u32,
}

impl Game {
    /// Notes that Play started this game at `now` (milliseconds).
    pub fn played(&mut self, now: i64) {
        self.last_played = Some(now);
        self.play_count = self.play_count.saturating_add(1);
    }
}

fn default_kind() -> String {
    "native".into()
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ApiKeys {
    pub openai: String,
    pub rawg: String,
    #[serde(default)]
    pub thegamesdb: String,
    pub youtube: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
struct StoreData {
    games: Vec<Game>,
    api_keys: ApiKeys,
    /// Id of the selected theme (file name without `.css`); none = built-in look.
    #[serde(default)]
    theme: Option<String>,
}

fn store_path(app: &tauri::AppHandle) -> PathBuf {
    let mut p = app.path().app_data_dir().unwrap_or_default();
    fs::create_dir_all(&p).ok();
    p.push("store.json");
    p
}

fn read(app: &tauri::AppHandle) -> StoreData {
    let path = store_path(app);
    fs::read_to_string(&path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn write(app: &tauri::AppHandle, data: &StoreData) {
    if let Ok(json) = serde_json::to_string_pretty(data) {
        fs::write(store_path(app), json).ok();
    }
}

pub fn get_games(app: &tauri::AppHandle) -> Vec<Game> {
    read(app).games
}

pub fn save_game(app: &tauri::AppHandle, game: Game) {
    let mut data = read(app);
    if let Some(idx) = data.games.iter().position(|g| g.id == game.id) {
        data.games[idx] = game;
    } else {
        data.games.push(game);
    }
    write(app, &data);
}

pub fn delete_game(app: &tauri::AppHandle, id: &str) {
    let mut data = read(app);
    data.games.retain(|g| g.id != id);
    write(app, &data);
}

pub fn get_api_keys(app: &tauri::AppHandle) -> ApiKeys {
    read(app).api_keys
}

pub fn save_api_keys(app: &tauri::AppHandle, keys: ApiKeys) {
    let mut data = read(app);
    data.api_keys = keys;
    write(app, &data);
}

pub fn get_game(app: &tauri::AppHandle, id: &str) -> Option<Game> {
    read(app).games.into_iter().find(|g| g.id == id)
}

pub fn get_theme(app: &tauri::AppHandle) -> Option<String> {
    read(app).theme
}

pub fn set_theme(app: &tauri::AppHandle, theme: Option<String>) {
    let mut data = read(app);
    data.theme = theme;
    write(app, &data);
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A library saved before plays were counted still loads, and counts from zero.
    #[test]
    fn counts_plays_from_zero_in_an_older_library() {
        let old = r#"{"id":"1","name":"X","executable_path":"/x","cover_url":null,"background_url":null,
            "screenshots":[],"description":null,"genres":[],"release_year":null,"metacritic":null,
            "youtube_video_id":null,"youtube_search_query":null,"platform":null,"added_at":1,"last_played":5}"#;
        let mut game: Game = serde_json::from_str(old).unwrap();
        assert_eq!((game.play_count, game.last_played), (0, Some(5)));
        game.played(10);
        game.played(20);
        assert_eq!((game.play_count, game.last_played), (2, Some(20)));
        let again: Game = serde_json::from_str(&serde_json::to_string(&game).unwrap()).unwrap();
        assert_eq!(again.play_count, 2);
    }
}
