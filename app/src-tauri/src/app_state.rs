//! Renderer key/value state, kept by Rust in fixed files in app_data_dir.
//!
//! Replaces tauri-plugin-store: its IPC `load` took a path from the renderer and resolved it with
//! `PathResolver::resolve(path, AppData)`, which only pushes the path onto the base, so an absolute
//! path or `..` let the WebView create or overwrite JSON files anywhere the user can write.
//! Here the renderer names a store by enum only; the file name is fixed in Rust.
//! Old plugin-store files are read once by their fixed old name (migration) and never deleted.
use serde_json::{Map, Value};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;

/// Makes every temp file name unique within the process (two writers never share one).
static TEMP_SEQ: AtomicU64 = AtomicU64::new(0);
use tauri::{AppHandle, Manager, State};

const MIB: usize = 1024 * 1024;
pub const MAX_KEY_LEN: usize = 256;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum StoreName {
    State,
    Databases
}

impl StoreName {
    pub const ALL: &'static [StoreName] = &[StoreName::State, StoreName::Databases];
    pub fn file_name(self) -> &'static str {
        match self {
            StoreName::State => "fluxslate-app-state.json",
            StoreName::Databases => "fluxslate-app-databases.json",
        }
    }
    /// The tauri-plugin-store file of 0.2.x, read once if the new file does not exist yet.
    pub fn legacy_file_name(self) -> &'static str {
        match self {
            StoreName::State => "fluxslate-state.json",
            StoreName::Databases => "fluxslate-databases.json",
        }
    }
    pub fn max_bytes(self) -> usize {
        match self {
            // Unsaved text of dirty and untitled tabs lives here (saved files are re-read from disk).
            StoreName::State => 32 * MIB,
            StoreName::Databases => 8 * MIB,
        }
    }
}

struct Loaded {
    map: Map<String, Value>,
}

#[derive(Default)]
pub struct AppStates {
    stores: Mutex<HashMap<StoreName, Loaded>>,
    notice: Mutex<Option<String>>,
}

/// Read a JSON-object file. Absent: empty, no notice. Oversized or unreadable: empty plus a notice
/// (the file itself is left untouched).
fn read_map(path: &Path, max: usize) -> (Map<String, Value>, Option<String>) {
    let Ok(meta) = fs::metadata(path) else { return (Map::new(), None) };
    if meta.len() as usize > max {
        return (Map::new(), Some(format!(
            "Saved app settings were larger than {} MiB and were not loaded; the app started with defaults. The old file was kept.",
            max / MIB
        )));
    }
    match fs::read(path).ok().and_then(|b| serde_json::from_slice::<Value>(&b).ok()) {
        Some(Value::Object(m)) => (m, None),
        _ => (Map::new(), Some(
            "Saved app settings could not be read and were not loaded; the app started with defaults. The old file was kept.".to_string(),
        )),
    }
}

/// The new file if present, else the 0.2.x plugin-store file (never deleted), else empty.
fn load_store(dir: &Path, name: StoreName) -> (Map<String, Value>, Option<String>) {
    let current = dir.join(name.file_name());
    if current.exists() {
        return read_map(&current, name.max_bytes());
    }
    read_map(&dir.join(name.legacy_file_name()), name.max_bytes())
}

/// Write via a temp file in the same folder, then rename, so a crash never leaves a half file.
pub fn write_atomic(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let dir = path.parent().ok_or("No folder")?;
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let tmp = dir.join(format!(
        ".{}.tmp-{}",
        path.file_name().and_then(|n| n.to_str()).unwrap_or("state"),
        std::process::id()
    ) + &format!("-{}", TEMP_SEQ.fetch_add(1, Ordering::Relaxed)));
    fs::write(&tmp, bytes).map_err(|e| e.to_string())?;
    fs::rename(&tmp, path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        e.to_string()
    })
}

/// Apply one set to a map: key capped, total size capped (checked before anything is written).
fn apply_set(map: &mut Map<String, Value>, key: String, value: Value, max: usize) -> Result<Vec<u8>, String> {
    if key.is_empty() || key.chars().count() > MAX_KEY_LEN {
        return Err(format!("A settings key must be 1 to {MAX_KEY_LEN} characters"));
    }
    let previous = map.insert(key.clone(), value);
    let bytes = serde_json::to_vec(map).map_err(|e| e.to_string())?;
    if bytes.len() > max {
        match previous {
            Some(p) => { map.insert(key, p); }
            None => { map.remove(&key); }
        }
        return Err(format!("App settings would exceed {} MiB; this change was not saved.", max / MIB));
    }
    Ok(bytes)
}

fn state_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_data_dir().map_err(|e| e.to_string())
}

fn with_store<T>(app: &AppHandle, states: &AppStates, name: StoreName, f: impl FnOnce(&mut Loaded) -> T) -> Result<T, String> {
    let mut stores = states.stores.lock().map_err(|_| "state lock poisoned".to_string())?;
    if !stores.contains_key(&name) {
        let (map, notice) = load_store(&state_dir(app)?, name);
        if let Some(n) = notice {
            if let Ok(mut slot) = states.notice.lock() {
                slot.get_or_insert(n);
            }
        }
        stores.insert(name, Loaded { map });
    }
    Ok(f(stores.get_mut(&name).expect("inserted above")))
}

#[tauri::command]
pub fn app_state_get(app: AppHandle, states: State<'_, AppStates>, store: StoreName, key: String) -> Result<Option<Value>, String> {
    with_store(&app, &states, store, |s| s.map.get(&key).cloned())
}

#[tauri::command]
pub fn app_state_set(app: AppHandle, states: State<'_, AppStates>, store: StoreName, key: String, value: Value) -> Result<(), String> {
    let path = state_dir(&app)?.join(store.file_name());
    // Write while holding the store lock, so concurrent sets reach disk in the order they changed memory.
    with_store(&app, &states, store, |s| {
        let bytes = apply_set(&mut s.map, key, value, store.max_bytes())?;
        write_atomic(&path, &bytes)
    })?
}

/// A one-time notice (corrupt or oversized saved settings), shown by the UI, then cleared.
#[tauri::command]
pub fn app_state_take_notice(app: AppHandle, states: State<'_, AppStates>) -> Option<String> {
    for name in StoreName::ALL {
        let _ = with_store(&app, &states, *name, |_| ());
    }
    states.notice.lock().ok().and_then(|mut n| n.take())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn dir(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("fluxslate-appstate-{tag}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn migration_present_absent_corrupt_oversized() {
        let name = StoreName::ALL[0];
        let d = dir("migrate");
        let (m, n) = load_store(&d, name);
        assert!(m.is_empty() && n.is_none(), "absent: empty, no notice");
        fs::write(d.join(name.legacy_file_name()), r#"{"settings":{"zoom":1.5}}"#).unwrap();
        let (m, n) = load_store(&d, name);
        assert_eq!(m["settings"]["zoom"], 1.5);
        assert!(n.is_none());
        fs::write(d.join(name.legacy_file_name()), "{not json").unwrap();
        let (m, n) = load_store(&d, name);
        assert!(m.is_empty() && n.is_some(), "corrupt: empty plus notice");
        assert!(d.join(name.legacy_file_name()).exists(), "the old file is never deleted");
        fs::write(d.join(name.legacy_file_name()), vec![b' '; name.max_bytes() + 1]).unwrap();
        let (m, n) = load_store(&d, name);
        assert!(m.is_empty() && n.unwrap().contains("MiB"), "oversized: empty plus notice");
        fs::write(d.join(name.file_name()), r#"{"a":1}"#).unwrap();
        assert_eq!(load_store(&d, name).0["a"], 1, "the new file wins over the old one");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn set_caps_key_and_total_size_before_writing() {
        let mut m = Map::new();
        assert!(apply_set(&mut m, "k".into(), Value::from(1), 1024).is_ok());
        assert!(apply_set(&mut m, "x".repeat(MAX_KEY_LEN + 1), Value::from(1), 1024).is_err());
        assert!(apply_set(&mut m, String::new(), Value::from(1), 1024).is_err());
        let big = Value::from("y".repeat(2000));
        assert!(apply_set(&mut m, "k".into(), big, 1024).is_err());
        assert_eq!(m["k"], 1, "a refused set leaves the previous value");
        assert!(apply_set(&mut m, "new".into(), Value::from("z".repeat(2000)), 1024).is_err());
        assert!(!m.contains_key("new"), "a refused new key is not kept");
    }

    #[test]
    fn atomic_write_replaces_and_leaves_no_temp_file() {
        let d = dir("atomic");
        let p = d.join("f.json");
        write_atomic(&p, b"one").unwrap();
        write_atomic(&p, b"two").unwrap();
        assert_eq!(fs::read(&p).unwrap(), b"two");
        assert_eq!(fs::read_dir(&d).unwrap().count(), 1, "no temp file left behind");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn store_files_are_fixed_and_never_the_rust_owned_lists() {
        for name in StoreName::ALL {
            for f in [name.file_name(), name.legacy_file_name()] {
                assert!(f.ends_with(".json") && !f.contains('/') && !f.contains('\\') && !f.contains(".."));
                assert_ne!(f, "approved-files.json");
                assert_ne!(f, "workspace-roots.json");
            }
        }
    }
}
