use super::{filename, load, Current, Document, Reply};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
};
use tauri::{AppHandle, Manager};

#[derive(Default)]
pub struct Folder(Mutex<Vec<PathBuf>>);

#[derive(serde::Serialize)]
pub struct Listing {
    name: String,
    files: Vec<String>,
}

fn markdown(path: &Path) -> bool {
    path.extension().and_then(|x| x.to_str()).is_some_and(|x| {
        ["md", "markdown", "mdown"]
            .iter()
            .any(|e| x.eq_ignore_ascii_case(e))
    })
}

fn scan(path: &Path) -> Reply<Vec<PathBuf>> {
    let mut files: Vec<_> = fs::read_dir(path)
        .map_err(|e| e.to_string())?
        .filter_map(Result::ok)
        .filter(|e| e.file_type().is_ok_and(|t| t.is_file()) && markdown(&e.path()))
        .map(|e| e.path())
        .collect();
    files.sort_by_cached_key(|p| filename(p).to_lowercase());
    Ok(files)
}

#[tauri::command]
pub async fn browse_folder(app: AppHandle) -> Reply<Option<Listing>> {
    tauri::async_runtime::spawn_blocking(move || -> Reply<Option<Listing>> {
        let Some(path) = rfd::FileDialog::new()
            .set_title("Browse Markdown files")
            .pick_folder()
        else {
            return Ok(None);
        };
        let files = scan(&path)?;
        let listing = Listing {
            name: filename(&path),
            files: files.iter().map(|p| filename(p)).collect(),
        };
        *app.state::<Folder>()
            .0
            .lock()
            .map_err(|_| "Folder unavailable")? = files;
        Ok(Some(listing))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn open_entry(app: AppHandle, index: usize) -> Reply<Document> {
    tauri::async_runtime::spawn_blocking(move || {
        let path = app
            .state::<Folder>()
            .0
            .lock()
            .map_err(|_| "Folder unavailable")?
            .get(index)
            .cloned()
            .ok_or("Choose a file from the current folder.")?;
        if !fs::symlink_metadata(&path).is_ok_and(|m| m.is_file()) {
            return Err("File unavailable. Browse the folder again.".into());
        }
        load(&app.state::<Current>(), path)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn lists_sorted_markdown_files_only() {
        let dir = tempfile::tempdir().unwrap();
        for name in ["z.md", "a.MD", "Notes.markdown", "ignored.exe", "test.txt"] {
            fs::write(dir.path().join(name), "").unwrap();
        }
        fs::create_dir(dir.path().join("sub.md")).unwrap();
        let files = scan(dir.path()).unwrap();
        assert_eq!(
            files.iter().map(|p| filename(p)).collect::<Vec<_>>(),
            ["a.MD", "Notes.markdown", "z.md"]
        );
    }
}
