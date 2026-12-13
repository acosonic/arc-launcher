use std::path::Path;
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

pub async fn identify_game(path: &str, openai_key: &str) -> String {
    let cleaned = clean_filename(path);
    if openai_key.is_empty() { return cleaned; }

    let client = reqwest::Client::new();
    let body = serde_json::json!({
        "model": "gpt-4o",
        "messages": [{"role":"user","content": format!(
            "What video game is this file referring to: \"{}\"? Reply with ONLY the full official game title.",
            cleaned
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

pub async fn build_game(path: String, keys: &ApiKeys) -> Game {
    let name = identify_game(&path, &keys.openai).await;
    let rawg = fetch_rawg(&name, &keys.rawg).await;
    let (yt_id, yt_query) = find_youtube(&name, &keys.youtube).await;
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
        youtube_search_query: Some(yt_query),
        platform: rawg.as_ref().and_then(|r| r.platform.clone()),
        added_at: now,
        last_played: None,
    }
}
