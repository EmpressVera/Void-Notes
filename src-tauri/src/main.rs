#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod folder;
mod python;
use serde::Serialize;
use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::Mutex,
};
use tauri::{AppHandle, Manager};
type Reply<T> = Result<T, String>;

#[derive(Serialize)]
struct Document {
    name: String,
    text: String,
    local: bool,
}
struct Snapshot {
    path: PathBuf,
    original: Vec<u8>,
}
#[derive(Default)]
struct Current(Mutex<Option<Snapshot>>);

fn filename(p: &Path) -> String {
    p.file_name()
        .unwrap_or_default()
        .to_string_lossy()
        .into_owned()
}

fn load(current: &Current, path: PathBuf) -> Reply<Document> {
    let original = fs::read(&path).map_err(|e| e.to_string())?;
    let text = std::str::from_utf8(&original)
        .map_err(|_| "Expected a UTF-8 document.")?
        .trim_start_matches('\u{feff}')
        .to_owned();
    let doc = Document {
        name: filename(&path),
        text,
        local: true,
    };
    *current.0.lock().map_err(|_| "Document lock failed")? = Some(Snapshot { path, original });
    Ok(doc)
}

fn picker() -> rfd::FileDialog {
    rfd::FileDialog::new().add_filter("Markdown and text", &["md", "markdown", "mdown", "txt"])
}

#[tauri::command]
fn start(app: AppHandle) -> Reply<Option<Document>> {
    if let Some(path) = std::env::args_os()
        .nth(1)
        .map(PathBuf::from)
        .filter(|p| p.is_file())
    {
        return load(
            &app.state::<Current>(),
            path.canonicalize().map_err(|e| e.to_string())?,
        )
        .map(Some);
    }
    Ok(None)
}

#[tauri::command]
async fn open_doc(app: AppHandle) -> Reply<Option<Document>> {
    tauri::async_runtime::spawn_blocking(move || {
        picker()
            .pick_file()
            .map(|p| load(&app.state::<Current>(), p))
            .transpose()
    })
    .await
    .map_err(|e| e.to_string())?
}

fn commit(path: &Path, data: &[u8], prior: Option<&Snapshot>) -> Reply<()> {
    let parent = path.parent().ok_or("Invalid file location")?;
    let mut tmp = tempfile::NamedTempFile::new_in(parent).map_err(|e| e.to_string())?;
    tmp.write_all(data)
        .and_then(|_| tmp.as_file().sync_all())
        .map_err(|e| e.to_string())?;
    if let Some(last) = prior {
        if fs::read(path).as_deref().ok() != Some(last.original.as_slice()) {
            return Err("The file changed on disk. Use Save as to keep a separate copy.".into());
        }
    }
    tmp.persist(path).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
async fn save(app: AppHandle, save_as: bool, name: String, text: String) -> Reply<Option<String>> {
    tauri::async_runtime::spawn_blocking(move || -> Reply<Option<String>> {
        let current = app.state::<Current>();
        let mut slot = current.0.lock().map_err(|_| "Document lock failed")?;
        let previous = slot.as_ref().filter(|_| !save_as);
        let path = if let Some(old) = previous {
            old.path.clone()
        } else {
            let suggested = filename(Path::new(&name));
            match picker().set_file_name(&suggested).save_file() {
                Some(p) => p,
                None => return Ok(None),
            }
        };
        let mut data = text;
        if let Some(old) = previous {
            if old.original.windows(2).any(|x| x == b"\r\n") {
                data = data.replace("\r\n", "\n").replace('\n', "\r\n");
            }
            if old.original.starts_with(b"\xef\xbb\xbf") {
                data.insert(0, '\u{feff}');
            }
        }
        commit(&path, data.as_bytes(), previous)?;
        let name = filename(&path);
        *slot = Some(Snapshot {
            path,
            original: data.into_bytes(),
        });
        Ok(Some(name))
    })
    .await
    .map_err(|e| e.to_string())?
}

fn allowed_link(href: &str) -> Reply<String> {
    let u = url::Url::parse(href).map_err(|e| e.to_string())?;
    match u.scheme() {
        "https" | "http" | "mailto" => Ok(u.to_string()),
        _ => Err("Unsupported link type".into()),
    }
}

#[tauri::command]
fn link(href: String) -> Reply<()> {
    open::that(allowed_link(&href)?).map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .manage(Current::default())
        .manage(folder::Folder::default())
        .invoke_handler(tauri::generate_handler![
            start,
            open_doc,
            folder::browse_folder,
            folder::open_entry,
            save,
            link,
            python::run
        ])
        .run(tauri::generate_context!())
        .expect("Void Notes could not start");
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn refuses_changed_files() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("note.md");
        commit(&path, b"old", None).unwrap();
        let prior = Snapshot {
            path: path.clone(),
            original: b"old".to_vec(),
        };
        commit(&path, b"new", Some(&prior)).unwrap();
        assert!(commit(&path, b"stale", Some(&prior)).is_err());
        assert_eq!(fs::read(&path).unwrap(), b"new");
    }
    #[test]
    fn external_links() {
        assert!(allowed_link("javascript:alert(1)").is_err());
        assert!(allowed_link("file:///C:/path").is_err());
        assert!(allowed_link("https://example.org").is_ok());
    }
}
