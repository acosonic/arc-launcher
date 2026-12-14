//! User themes: plain `.css` files in `<app data>/themes/`.
//!
//! A theme is arbitrary CSS, injected after the app's own stylesheet. Most
//! themes only override the colour variables on `:root`, but nothing stops
//! one from restyling anything else.

use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::Manager;

/// Files bigger than this are skipped; a theme has no reason to be this large.
const MAX_THEME_SIZE: u64 = 2 * 1024 * 1024;

/// Written into the themes folder the first time it is created.
const EXAMPLES: &[(&str, &str)] = &[
    ("README.md", include_str!("../themes/README.md")),
    ("nord.css", include_str!("../themes/nord.css")),
    ("dracula.css", include_str!("../themes/dracula.css")),
    ("paper-light.css", include_str!("../themes/paper-light.css")),
    ("synthwave.css", include_str!("../themes/synthwave.css")),
];

#[derive(Debug, Clone, Serialize)]
pub struct Theme {
    /// File name without `.css`.
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub css: String,
}

/// The themes folder; created and filled with the examples on first use.
/// A folder that already exists is left alone, so deleted examples stay deleted.
pub fn dir(app: &tauri::AppHandle) -> PathBuf {
    let mut p = app.path().app_data_dir().unwrap_or_default();
    p.push("themes");
    if !p.exists() && fs::create_dir_all(&p).is_ok() {
        for (name, body) in EXAMPLES {
            fs::write(p.join(name), body).ok();
        }
    }
    p
}

pub fn list(app: &tauri::AppHandle) -> Vec<Theme> {
    list_dir(&dir(app))
}

fn list_dir(dir: &Path) -> Vec<Theme> {
    let mut themes: Vec<Theme> = fs::read_dir(dir)
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|e| load(&e.path()))
        .collect();
    themes.sort_by_key(|t| t.name.to_lowercase());
    themes
}

fn load(path: &Path) -> Option<Theme> {
    let is_css = path
        .extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| e.eq_ignore_ascii_case("css"));
    if !is_css || !path.is_file() || fs::metadata(path).ok()?.len() > MAX_THEME_SIZE {
        return None;
    }
    let id = path.file_stem()?.to_str()?.to_string();
    let css = fs::read_to_string(path).ok()?;
    Some(Theme {
        name: tag(&css, "name").unwrap_or_else(|| id.clone()),
        description: tag(&css, "description"),
        id,
        css,
    })
}

/// Reads `@name Something` style tags from the comment at the top of a theme.
fn tag(css: &str, key: &str) -> Option<String> {
    let needle = format!("@{} ", key);
    css.lines().take(30).find_map(|line| {
        let rest = &line[line.find(&needle)? + needle.len()..];
        let value = rest.trim().trim_end_matches("*/").trim();
        (!value.is_empty()).then(|| value.to_string())
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_tags_from_header() {
        let css = "/*\n * @name  Nord Night \n * @description Cold and blue */\n:root{}";
        assert_eq!(tag(css, "name").as_deref(), Some("Nord Night"));
        assert_eq!(tag(css, "description").as_deref(), Some("Cold and blue"));
        assert_eq!(tag("/* @name One */", "name").as_deref(), Some("One"));
        assert_eq!(tag(":root{}", "name"), None);
    }

    #[test]
    fn bundled_examples_are_named() {
        for (file, body) in EXAMPLES.iter().filter(|(f, _)| f.ends_with(".css")) {
            assert!(tag(body, "name").is_some(), "{} has no @name", file);
        }
    }

    #[test]
    fn lists_only_css_files_sorted_by_name() {
        let d = std::env::temp_dir().join(format!("arc-themes-{}", std::process::id()));
        fs::create_dir_all(&d).unwrap();
        fs::write(d.join("b.css"), "/* @name Zebra */").unwrap();
        fs::write(d.join("a.CSS"), ":root{}").unwrap();
        fs::write(d.join("notes.txt"), "x").unwrap();
        let got: Vec<_> = list_dir(&d).into_iter().map(|t| (t.id, t.name)).collect();
        fs::remove_dir_all(&d).ok();
        assert_eq!(got, [("a".into(), "a".into()), ("b".into(), "Zebra".into())]);
    }
}
