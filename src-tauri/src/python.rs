use crate::Reply;
use serde_json::Value;
use std::{
    env,
    io::Write,
    path::PathBuf,
    process::{Command, Stdio},
    sync::Mutex,
};

static ACTIVE: Mutex<()> = Mutex::new(());
const RUNNER: &str = include_str!("../runner.py");

fn interpreter() -> Reply<PathBuf> {
    let mut candidates = Vec::new();
    if let Some(custom) = env::var_os("VOIDNOTES_PYTHON") {
        let p = PathBuf::from(custom);
        if p.is_absolute() && p.is_file() {
            return Ok(p);
        }
        return Err("VOIDNOTES_PYTHON must be an absolute path to python.exe.".into());
    }
    if let Some(dir) = env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|p| p.to_path_buf()))
    {
        candidates.push(dir.join("python").join("python.exe"));
    }
    let local = env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .or_else(|| env::var_os("USERPROFILE").map(|p| PathBuf::from(p).join("AppData/Local")));
    for v in ["3.13", "3.14", "3.15", "3.12", "3.11"] {
        let short = v.replace('.', "");
        if let Some(dir) = &local {
            candidates.push(dir.join(format!("Python/pythoncore-{v}-64/python.exe")));
            candidates.push(dir.join(format!("Programs/Python/Python{short}/python.exe")));
        }
        if let Some(dir) = env::var_os("ProgramFiles") {
            candidates.push(PathBuf::from(dir).join(format!("Python{short}/python.exe")));
        }
    }
    candidates.into_iter().find(|p| p.is_file()).ok_or_else(||
        "Python unavailable. Set VOIDNOTES_PYTHON to Python 3.11+ or place the Python runtime in python/ beside VoidNotes.exe.".into())
}

fn execute(data: Value) -> Reply<Value> {
    let _guard = ACTIVE
        .try_lock()
        .map_err(|_| "A Python block is already running.")?;
    let input = serde_json::to_vec(&data).map_err(|e| e.to_string())?;
    if input.len() > 1_000_000 {
        return Err("Python request exceeds 1 MB.".into());
    }
    let mut command = Command::new(interpreter()?);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000); // CREATE_NO_WINDOW
    }
    let mut proc = command
        .args(["-I", "-X", "utf8", "-c", RUNNER])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| e.to_string())?;
    let result = proc
        .stdin
        .take()
        .ok_or("Python input unavailable")?
        .write_all(&input);
    let output = proc.wait_with_output().map_err(|e| e.to_string())?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).into_owned());
    }
    result.map_err(|e| e.to_string())?;
    serde_json::from_slice(&output.stdout).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn run(data: Value) -> Reply<Value> {
    tauri::async_runtime::spawn_blocking(move || execute(data))
        .await
        .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "requires a configured Python runtime"]
    fn python_roundtrip() {
        let answer = super::execute(serde_json::json!({"code":"print(6*7)"})).unwrap();
        assert_eq!(answer["output"].as_str().unwrap().trim(), "42");
    }
}
