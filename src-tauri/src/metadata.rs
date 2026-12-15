use std::path::Path;
use crate::platform::{self, KIND_EMULATOR};
use crate::store::{ApiKeys, Game};

fn clean_filename(path: &str) -> String {
    let stem = Path::new(path)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or(path);
    let mut out = String::new();
    let mut depth = 0usize;
    for ch in stem.chars() {
        match ch {
            '[' | '(' => depth += 1,
            ']' | ')' => { depth = depth.saturating_sub(1); }
            _ if depth == 0 => out.push(ch),
            _ => {}
        }
    }
    out.replace(['_', '.', '-'], " ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

pub async fn identify_game(path: &str, openai_key: &str, platform: Option<&str>) -> String {
    let cleaned = clean_filename(path);
    if openai_key.is_empty() { return cleaned; }

    let client = reqwest::Client::new();
    let body = serde_json::json!({
        "model": "gpt-4o",
        "messages": [{"role":"user","content": format!(
            "What video game is this file referring to: \"{}\"{}? Reply with ONLY the full official game title.",
            cleaned,
            platform.map(|p| format!(" (a {} game)", p)).unwrap_or_default()
        )}],
        "max_tokens": 50
    });
    let result = async {
        let resp = client.post("https://api.openai.com/v1/chat/completions")
            .bearer_auth(openai_key).json(&body).send().await.ok()?;
        let json: serde_json::Value = resp.json().await.ok()?;
        json["choices"][0]["message"]["content"].as_str().map(|s| s.trim().to_string())
    }.await;
    result.unwrap_or(cleaned)
}

pub struct RawgData {
    pub name: String,
    pub cover_url: Option<String>,
    pub background_url: Option<String>,
    pub screenshots: Vec<String>,
    pub description: Option<String>,
    pub genres: Vec<String>,
    pub release_year: Option<i32>,
    pub metacritic: Option<i32>,
    pub platform: Option<String>,
}

pub async fn fetch_rawg(name: &str, rawg_key: &str) -> Option<RawgData> {
    if rawg_key.is_empty() { return None; }
    let client = reqwest::Client::new();

    let search: serde_json::Value = client
        .get("https://api.rawg.io/api/games")
        .query(&[("key", rawg_key), ("search", name), ("page_size", "1")])
        .send().await.ok()?.json().await.ok()?;

    let game_id = search["results"][0]["id"].as_u64()?;

    let detail: serde_json::Value = client
        .get(format!("https://api.rawg.io/api/games/{}", game_id))
        .query(&[("key", rawg_key)])
        .send().await.ok()?.json().await.ok()?;

    let ss_resp: serde_json::Value = client
        .get(format!("https://api.rawg.io/api/games/{}/screenshots", game_id))
        .query(&[("key", rawg_key), ("page_size", "8")])
        .send().await.ok()?.json().await.ok()?;

    let screenshots = ss_resp["results"].as_array().map(|a|
        a.iter().filter_map(|s| s["image"].as_str().map(String::from)).collect()
    ).unwrap_or_default();

    let genres = detail["genres"].as_array().map(|a|
        a.iter().filter_map(|g| g["name"].as_str().map(String::from)).collect()
    ).unwrap_or_default();

    let platform = detail["platforms"].as_array().map(|a|
        a.iter().take(3)
            .filter_map(|p| p["platform"]["name"].as_str().map(String::from))
            .collect::<Vec<_>>().join(", ")
    ).unwrap_or_default();

    let release_year = detail["released"].as_str()
        .and_then(|d| d.split('-').next())
        .and_then(|y| y.parse::<i32>().ok());

    Some(RawgData {
        name: detail["name"].as_str().unwrap_or(name).to_string(),
        cover_url: detail["background_image"].as_str().map(String::from),
        background_url: detail["background_image_additional"].as_str()
            .or_else(|| detail["background_image"].as_str()).map(String::from),
        screenshots,
        description: detail["description_raw"].as_str().map(String::from),
        genres,
        release_year,
        metacritic: detail["metacritic"].as_i64().map(|m| m as i32),
        platform: if platform.is_empty() { None } else { Some(platform) },
    })
}

/// TheGamesDB genre id → name (from /v1/Genres, a fixed list).
fn tgdb_genre(id: u64) -> Option<&'static str> {
    Some(match id {
        1 => "Action", 2 => "Adventure", 3 => "Construction and Management Simulation",
        4 => "Role-Playing", 5 => "Puzzle", 6 => "Strategy", 7 => "Racing", 8 => "Shooter",
        9 => "Life Simulation", 10 => "Fighting", 11 => "Sports", 12 => "Sandbox",
        13 => "Flight Simulator", 14 => "MMO", 15 => "Platform", 16 => "Stealth", 17 => "Music",
        18 => "Horror", 19 => "Vehicle Simulation", 20 => "Board", 21 => "Education",
        22 => "Family", 23 => "Party", 24 => "Productivity", 25 => "Quiz", 26 => "Utility",
        27 => "Virtual Console", 28 => "Unofficial", 29 => "GBA Video / PSP Video", 30 => "Demo",
        _ => return None,
    })
}

/// Metadata from TheGamesDB — used when RAWG has no key or no match.
/// Strong on retro / emulated platforms where RAWG is thin.
pub async fn fetch_thegamesdb(name: &str, key: &str) -> Option<RawgData> {
    if key.is_empty() { return None; }
    let client = reqwest::Client::new();

    let search: serde_json::Value = client
        .get("https://api.thegamesdb.net/v1/Games/ByGameName")
        .query(&[("apikey", key), ("name", name),
                 ("fields", "overview,genres,platform"), ("include", "platform")])
        .send().await.ok()?.json().await.ok()?;

    let game = search["data"]["games"].as_array()?.first()?;
    let game_id = game["id"].as_u64()?;

    let genres = game["genres"].as_array().map(|a|
        a.iter().filter_map(|g| g.as_u64()).filter_map(tgdb_genre).map(String::from).collect()
    ).unwrap_or_default();

    let platform = game["platform"].as_u64()
        .and_then(|pid| search["include"]["platform"][pid.to_string()]["name"].as_str())
        .map(String::from);

    let release_year = game["release_date"].as_str()
        .and_then(|d| d.split('-').next())
        .and_then(|y| y.parse::<i32>().ok());

    // Separate call carries box art, fanart and screenshots.
    let (cover_url, background_url, screenshots) = async {
        let imgs: serde_json::Value = client
            .get("https://api.thegamesdb.net/v1/Games/Images")
            .query(&[("apikey", key), ("games_id", game_id.to_string().as_str())])
            .send().await.ok()?.json().await.ok()?;
        let base = imgs["data"]["base_url"]["original"].as_str().unwrap_or("").to_string();
        let list = imgs["data"]["images"][game_id.to_string()].as_array()?;
        let url = |f: &str| format!("{}{}", base, f);

        let cover = list.iter().find(|i|
                i["type"] == "boxart" && i["side"] == "front")
            .and_then(|i| i["filename"].as_str()).map(url);
        let fanart = list.iter().find(|i| i["type"] == "fanart")
            .and_then(|i| i["filename"].as_str()).map(url);
        let shots = list.iter()
            .filter(|i| i["type"] == "screenshot")
            .filter_map(|i| i["filename"].as_str()).take(8).map(url).collect::<Vec<_>>();
        Some((cover, fanart, shots))
    }.await.unwrap_or((None, None, Vec::new()));

    Some(RawgData {
        name: game["game_title"].as_str().unwrap_or(name).to_string(),
        background_url: background_url.or_else(|| cover_url.clone()),
        cover_url,
        screenshots,
        description: game["overview"].as_str()
            .filter(|s| !s.is_empty()).map(|s| s.replace("\r\n", "\n")),
        genres,
        release_year,
        metacritic: None, // TheGamesDB has an ESRB rating, not a numeric score.
        platform,
    })
}

pub async fn find_youtube(name: &str, yt_key: &str) -> (Option<String>, String) {
    let query = format!("{} official trailer", name);
    if yt_key.is_empty() { return (None, query); }

    let client = reqwest::Client::new();
    let video_id = async {
        let resp = client
            .get("https://www.googleapis.com/youtube/v3/search")
            .query(&[("key", yt_key), ("q", query.as_str()), ("part", "snippet"), ("type", "video"), ("maxResults", "1")])
            .send().await.ok()?;
        let json: serde_json::Value = resp.json().await.ok()?;
        json["items"][0]["id"]["videoId"].as_str().map(String::from)
    }.await;

    (video_id, query)
}

pub const KIND_ANDROID: &str = "android";
pub const APP_SCHEME: &str = "android-app://";

/// A library entry for an installed Android app. Its name and icon come from
/// the device. With `lookup`, cover art and a description are also looked up
/// online by name; that is left to the user (the Refresh button), because a
/// mobile game often has no entry, or shares its name with something else.
pub async fn build_app_game(package: &str, label: &str, icon: Option<String>, keys: &ApiKeys, lookup: bool) -> Game {
    let (meta, yt_id, yt_query) = if lookup {
        let mut meta = fetch_rawg(label, &keys.rawg).await;
        if meta.is_none() {
            meta = fetch_thegamesdb(label, &keys.thegamesdb).await;
        }
        let (yt_id, yt_query) = find_youtube(label, &keys.youtube).await;
        (meta, yt_id, Some(yt_query))
    } else {
        (None, None, None)
    };
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_millis() as i64;

    Game {
        id: uuid::Uuid::new_v4().to_string(),
        // The name on the device is the one the user knows it by.
        name: label.to_string(),
        executable_path: format!("{}{}", APP_SCHEME, package),
        cover_url: meta.as_ref().and_then(|r| r.cover_url.clone()),
        background_url: meta.as_ref().and_then(|r| r.background_url.clone()),
        screenshots: meta.as_ref().map(|r| r.screenshots.clone()).unwrap_or_default(),
        description: meta.as_ref().and_then(|r| r.description.clone()),
        genres: meta.as_ref().map(|r| r.genres.clone()).unwrap_or_default(),
        release_year: meta.as_ref().and_then(|r| r.release_year),
        metacritic: meta.as_ref().and_then(|r| r.metacritic),
        youtube_video_id: yt_id,
        youtube_search_query: yt_query,
        platform: Some("Android".into()),
        kind: KIND_ANDROID.to_string(),
        emu_platform: None,
        icon,
        launch_args: None,
        favorite: false,
        folder: None,
        tags: Vec::new(),
        added_at: now,
        last_played: None,
    }
}

pub async fn build_game(path: String, keys: &ApiKeys) -> Game {
    let detected = platform::classify(Path::new(&path));
    // An emulator is not a game: looking it up would return a random title.
    let is_emulator = detected.kind == KIND_EMULATOR;
    let (name, rawg, yt_id, yt_query) = if is_emulator {
        (clean_filename(&path), None, None, None)
    } else {
        let name = identify_game(&path, &keys.openai, detected.platform).await;
        let mut meta = fetch_rawg(&name, &keys.rawg).await;
        if meta.is_none() {
            meta = fetch_thegamesdb(&name, &keys.thegamesdb).await;
        }
        let (yt_id, yt_query) = find_youtube(&name, &keys.youtube).await;
        (name, meta, yt_id, Some(yt_query))
    };
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_millis() as i64;

    Game {
        id: uuid::Uuid::new_v4().to_string(),
        name: rawg.as_ref().map(|r| r.name.clone()).unwrap_or(name),
        executable_path: path,
        cover_url: rawg.as_ref().and_then(|r| r.cover_url.clone()),
        background_url: rawg.as_ref().and_then(|r| r.background_url.clone()),
        screenshots: rawg.as_ref().map(|r| r.screenshots.clone()).unwrap_or_default(),
        description: rawg.as_ref().and_then(|r| r.description.clone()),
        genres: rawg.as_ref().map(|r| r.genres.clone()).unwrap_or_default(),
        release_year: rawg.as_ref().and_then(|r| r.release_year),
        metacritic: rawg.as_ref().and_then(|r| r.metacritic),
        youtube_video_id: yt_id,
        youtube_search_query: yt_query,
        platform: rawg.as_ref().and_then(|r| r.platform.clone()),
        kind: detected.kind.to_string(),
        emu_platform: detected.platform.map(String::from),
        icon: None,
        launch_args: None,
        favorite: false,
        folder: None,
        tags: Vec::new(),
        added_at: now,
        last_played: None,
    }
}
