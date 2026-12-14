//! User themes, in `<app data>/themes/`.
//!
//! A theme is either a single `.css` file or a folder holding `theme.css`
//! and Smarty-style `.tpl` templates. The CSS is arbitrary and injected after
//! the app's own stylesheet; the templates replace the markup of whole views
//! (rendered and sanitised by the frontend, see `src/lib/tpl`).

use serde::Serialize;
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::Manager;

/// Files bigger than this are skipped; a theme has no reason to be this large.
const MAX_THEME_SIZE: u64 = 2 * 1024 * 1024;

/// A folder theme may not carry more templates than this.
const MAX_TEMPLATES: usize = 40;

/// Lists the examples that were already written once, one path per line.
const INSTALLED: &str = ".examples";

/// Examples copied into the themes folder. Each is written once: an example
/// the user edited or deleted is never written again.
const EXAMPLES: &[(&str, &str)] = &[
    ("README.md", include_str!("../themes/README.md")),
    ("nord.css", include_str!("../themes/nord.css")),
    ("dracula.css", include_str!("../themes/dracula.css")),
    ("paper-light.css", include_str!("../themes/paper-light.css")),
    ("synthwave.css", include_str!("../themes/synthwave.css")),
    ("portal-2005/theme.css", include_str!("../themes/portal-2005/theme.css")),
    ("portal-2005/sidebar.tpl", include_str!("../themes/portal-2005/sidebar.tpl")),
    ("portal-2005/library.tpl", include_str!("../themes/portal-2005/library.tpl")),
    ("portal-2005/game-row.tpl", include_str!("../themes/portal-2005/game-row.tpl")),
    ("portal-2005/game-page.tpl", include_str!("../themes/portal-2005/game-page.tpl")),
];

#[derive(Debug, Clone, Serialize)]
pub struct Theme {
    /// File name without `.css`, or the folder name.
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub css: String,
    /// Template source by file name (`library.tpl`); only folder themes have any.
    pub templates: BTreeMap<String, String>,
}

/// The themes folder, created on first use, with any new examples added.
pub fn dir(app: &tauri::AppHandle) -> PathBuf {
    let mut p = app.path().app_data_dir().unwrap_or_default();
    p.push("themes");
    if fs::create_dir_all(&p).is_ok() {
        install_examples(&p, EXAMPLES);
    }
    p
}

/// Writes the examples not yet recorded as installed. Existing files are
/// never overwritten, so a user's edits survive an update that changes an
/// example, and a deleted example stays deleted.
fn install_examples(dir: &Path, examples: &[(&str, &str)]) {
    let marker = dir.join(INSTALLED);
    let recorded = fs::read_to_string(&marker).unwrap_or_default();
    let mut done: Vec<&str> = recorded.lines().collect();
    let before = done.len();
    for (name, body) in examples {
        if done.contains(name) {
            continue;
        }
        let target = dir.join(name);
        if !target.exists() {
            if let Some(parent) = target.parent() {
                fs::create_dir_all(parent).ok();
            }
            if fs::write(&target, body).is_err() {
                continue;
            }
        }
        done.push(name);
    }
    if done.len() != before {
        fs::write(marker, done.join("\n")).ok();
    }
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

fn has_ext(path: &Path, ext: &str) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| e.eq_ignore_ascii_case(ext))
}

/// Reads a text file, unless it is unreasonably large.
fn read_small(path: &Path) -> Option<String> {
    if !path.is_file() || fs::metadata(path).ok()?.len() > MAX_THEME_SIZE {
        return None;
    }
    fs::read_to_string(path).ok()
}

fn load(path: &Path) -> Option<Theme> {
    if path.is_dir() {
        return load_folder(path);
    }
    if !has_ext(path, "css") {
        return None;
    }
    let id = path.file_stem()?.to_str()?.to_string();
    let css = read_small(path)?;
    Some(Theme {
        name: tag(&css, "name").unwrap_or_else(|| id.clone()),
        description: tag(&css, "description"),
        id,
        css,
        templates: BTreeMap::new(),
    })
}

/// A folder is a theme when it has a `theme.css` or at least one template.
fn load_folder(path: &Path) -> Option<Theme> {
    let id = path.file_name()?.to_str()?.to_string();
    if id.starts_with('.') {
        return None;
    }
    let css = read_small(&path.join("theme.css")).unwrap_or_default();
    let mut templates = BTreeMap::new();
    for entry in fs::read_dir(path).into_iter().flatten().flatten() {
        let file = entry.path();
        if templates.len() >= MAX_TEMPLATES || !has_ext(&file, "tpl") {
            continue;
        }
        if let (Some(name), Some(body)) = (file.file_name().and_then(|n| n.to_str()), read_small(&file)) {
            templates.insert(name.to_string(), body);
        }
    }
    if css.is_empty() && templates.is_empty() {
        return None;
    }
    Some(Theme {
        name: tag(&css, "name").unwrap_or_else(|| id.clone()),
        description: tag(&css, "description"),
        id,
        css,
        templates,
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

    fn temp(label: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("arc-{}-{}", label, std::process::id()));
        fs::remove_dir_all(&d).ok();
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn loads_folder_theme_with_templates() {
        let d = temp("folder");
        fs::create_dir_all(d.join("retro")).unwrap();
        fs::write(d.join("retro/theme.css"), "/* @name Retro */").unwrap();
        fs::write(d.join("retro/library.tpl"), "{$count}").unwrap();
        fs::write(d.join("retro/notes.txt"), "x").unwrap();
        fs::create_dir_all(d.join("only-tpl")).unwrap();
        fs::write(d.join("only-tpl/sidebar.tpl"), "s").unwrap();
        fs::create_dir_all(d.join("empty")).unwrap();
        let got = list_dir(&d);
        fs::remove_dir_all(&d).ok();
        let summary: Vec<_> = got
            .iter()
            .map(|t| (t.id.as_str(), t.name.as_str(), t.templates.keys().cloned().collect::<Vec<_>>()))
            .collect();
        assert_eq!(
            summary,
            [
                ("only-tpl", "only-tpl", vec!["sidebar.tpl".to_string()]),
                ("retro", "Retro", vec!["library.tpl".to_string()]),
            ]
        );
    }

    #[test]
    fn examples_are_written_once_and_never_overwritten() {
        let d = temp("examples");
        fs::write(d.join("mine.css"), "edited").unwrap();
        let first: &[(&str, &str)] = &[("mine.css", "original"), ("a/b.tpl", "tpl")];
        install_examples(&d, first);
        assert_eq!(fs::read_to_string(d.join("mine.css")).unwrap(), "edited");
        assert_eq!(fs::read_to_string(d.join("a/b.tpl")).unwrap(), "tpl");

        // Deleted by the user: stays deleted. A new example still arrives.
        fs::remove_dir_all(d.join("a")).unwrap();
        install_examples(&d, &[first[0], first[1], ("new.css", "n")]);
        assert!(!d.join("a").exists());
        assert_eq!(fs::read_to_string(d.join("new.css")).unwrap(), "n");
        fs::remove_dir_all(&d).ok();
    }

    #[test]
    fn lists_only_css_files_sorted_by_name() {
        let d = temp("themes");
        fs::write(d.join("b.css"), "/* @name Zebra */").unwrap();
        fs::write(d.join("a.CSS"), ":root{}").unwrap();
        fs::write(d.join("notes.txt"), "x").unwrap();
        let got: Vec<_> = list_dir(&d).into_iter().map(|t| (t.id, t.name)).collect();
        fs::remove_dir_all(&d).ok();
        assert_eq!(got, [("a".into(), "a".into()), ("b".into(), "Zebra".into())]);
    }
}
