//! Listing folders for the in-app folder picker, used where the system has
//! no folder dialog that returns a real path (Android).

use serde::Serialize;
use std::fs;
use std::path::Path;

#[derive(Serialize, Debug, PartialEq)]
pub struct FolderEntry {
    pub name: String,
    pub path: String,
}

#[derive(Serialize, Debug)]
pub struct FolderListing {
    pub path: String,
    /// The folder above, when there is one.
    pub parent: Option<String>,
    pub folders: Vec<FolderEntry>,
}

/// The folders inside `path`, sorted by name without regard to case. Hidden
/// folders are left out; files are not listed.
pub fn list(path: &str) -> Result<FolderListing, String> {
    let dir = Path::new(path);
    if !dir.is_dir() {
        return Err(format!("Not a folder: {}", path));
    }
    let rd = fs::read_dir(dir).map_err(|e| format!("Cannot open {}: {}", path, e))?;
    let mut folders: Vec<FolderEntry> = rd
        .flatten()
        .filter(|e| e.path().is_dir())
        .filter_map(|e| {
            let name = e.file_name().to_string_lossy().into_owned();
            if name.starts_with('.') {
                return None;
            }
            Some(FolderEntry { name, path: e.path().to_string_lossy().into_owned() })
        })
        .collect();
    folders.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()).then(a.name.cmp(&b.name)));
    Ok(FolderListing {
        path: dir.to_string_lossy().into_owned(),
        parent: dir.parent().map(|p| p.to_string_lossy().into_owned()).filter(|p| !p.is_empty()),
        folders,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lists_folders_sorted_without_files_or_hidden() {
        let dir = std::env::temp_dir().join(format!("arc-browse-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        for sub in ["roms", "Games", ".hidden", "apps"] {
            fs::create_dir_all(dir.join(sub)).unwrap();
        }
        fs::write(dir.join("file.txt"), b"x").unwrap();

        let listing = list(dir.to_str().unwrap()).unwrap();
        let names: Vec<&str> = listing.folders.iter().map(|f| f.name.as_str()).collect();
        assert_eq!(names, ["apps", "Games", "roms"]);
        assert_eq!(listing.parent.as_deref(), dir.parent().and_then(|p| p.to_str()));
        assert_eq!(listing.folders[1].path, dir.join("Games").to_string_lossy());

        assert!(list(dir.join("file.txt").to_str().unwrap()).is_err());
        assert!(list(dir.join("missing").to_str().unwrap()).is_err());
        let _ = fs::remove_dir_all(&dir);
    }
}
