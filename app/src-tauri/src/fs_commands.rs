use serde::Serialize;
use std::collections::HashSet;
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

const MAX_TREE_DEPTH: usize = 32;
const MAX_TREE_ENTRIES: usize = 20_000;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FsTreeNode {
    pub children: Vec<FsTreeNode>,
    pub is_directory: bool,
    pub name: String,
    pub path: String,
}

fn normalize(path: &Path) -> String {
    // fs::canonicalize returns `\\?\C:\x` on Windows; hand the renderer the plain local form
    // (`//?/C:/x` would come back as a UNC-looking path).
    let s = path.to_string_lossy();
    let b = s.as_bytes();
    let plain = if s.starts_with(r"\\?\") && b.len() >= 6 && b[4].is_ascii_alphabetic() && b[5] == b':' { &s[4..] } else { &s[..] };
    plain.replace('\\', "/")
}

#[cfg(test)]
mod normalize_tests {
    use super::normalize;
    use std::path::Path;

    #[test]
    fn verbatim_local_paths_reach_the_renderer_in_plain_form() {
        assert_eq!(normalize(Path::new(r"\\?\C:\Docs\a.md")), "C:/Docs/a.md");
        assert_eq!(normalize(Path::new(r"C:\Docs\a.md")), "C:/Docs/a.md");
        assert_eq!(normalize(Path::new(r"\\?\UNC\host\s\a.md")), "//?/UNC/host/s/a.md");
    }
}

// ─── Workspace confinement ───────────────────────────────────────
//
// The custom fs_* commands run with full process privileges and bypass the
// tauri-plugin-fs scope ACL. To prevent path traversal (a REST caller, or any
// code holding the API token, reaching arbitrary files), every fs_* command
// must confine the requested path to a registered workspace root or the app's
// own data directory. Roots are registered when openWorkspace runs.

#[derive(Default)]
pub struct WorkspaceRoots(pub Mutex<HashSet<PathBuf>>);

/// Canonicalize a directory we control (a registered root or app-data dir).
/// Returns None if it cannot be canonicalized (e.g. does not exist yet).
fn canonical_dir(path: &Path) -> Option<PathBuf> {
    fs::canonicalize(path).ok()
}

/// Resolve the requested path to an absolute, lexically-normalized form WITHOUT
/// requiring it to exist. Symlink resolution is handled separately for the
/// existing-ancestor portion so that not-yet-created files can still be checked.
fn lexically_resolve(path: &Path) -> PathBuf {
    let mut out = PathBuf::new();
    for comp in path.components() {
        match comp {
            Component::ParentDir => {
                out.pop();
            }
            Component::CurDir => {}
            other => out.push(other.as_os_str()),
        }
    }
    out
}

/// Canonicalize the requested path against the real filesystem as far as it
/// exists, then re-append the remaining (not-yet-created) components. This
/// resolves symlinks in the existing prefix so an attacker cannot escape a root
/// through a symlinked ancestor, while still allowing create/write of new files.
fn resolve_for_check(path: &Path) -> Result<PathBuf, String> {
    if let Ok(c) = fs::canonicalize(path) {
        return Ok(c);
    }
    // Walk up to the deepest existing ancestor, canonicalize it, then re-append.
    let mut ancestor = path.to_path_buf();
    let mut tail: Vec<std::ffi::OsString> = Vec::new();
    loop {
        if let Some(file_name) = ancestor.file_name() {
            tail.push(file_name.to_os_string());
        } else {
            return Err("Invalid path".to_string());
        }
        ancestor = match ancestor.parent() {
            Some(p) if !p.as_os_str().is_empty() => p.to_path_buf(),
            _ => return Err("Path has no resolvable parent".to_string()),
        };
        if let Ok(c) = fs::canonicalize(&ancestor) {
            let mut resolved = c;
            for part in tail.iter().rev() {
                resolved.push(part);
            }
            // Re-normalize lexically to collapse any `..` that survived in tail.
            return Ok(lexically_resolve(&resolved));
        }
        if ancestor.parent().is_none() {
            return Err("No existing ancestor for path".to_string());
        }
    }
}

fn allowed_roots(app: &AppHandle, roots: &State<WorkspaceRoots>) -> Vec<PathBuf> {
    let mut out: Vec<PathBuf> = roots
        .0
        .lock()
        .map(|set| set.iter().cloned().collect())
        .unwrap_or_default();
    // Always allow the app's own data/config dirs (store plugin, session, etc.).
    if let Ok(dir) = app.path().app_data_dir() {
        if let Some(c) = canonical_dir(&dir) {
            out.push(c);
        } else {
            out.push(lexically_resolve(&dir));
        }
    }
    if let Ok(dir) = app.path().app_config_dir() {
        if let Some(c) = canonical_dir(&dir) {
            out.push(c);
        } else {
            out.push(lexically_resolve(&dir));
        }
    }
    out
}

/// True if `resolved` is equal to or nested under any allowed root.
fn path_within_roots(resolved: &Path, allow: &[PathBuf]) -> bool {
    allow.iter().any(|root| resolved == *root || resolved.starts_with(root))
}

/// True if `resolved` is one of the Rust-owned approval lists inside `local_dir`.
/// The name check ignores case so a case-insensitive file system cannot be used to slip past.
fn is_approval_list(resolved: &Path, local_dir: &Path) -> bool {
    let Some(name) = resolved.file_name().and_then(|n| n.to_str()) else {
        return false;
    };
    // Windows drops trailing dots and spaces when it opens a file, so they are dropped here too.
    let name = name.trim_end_matches(['.', ' ']);
    let listed = name.eq_ignore_ascii_case(APPROVED_ROOTS_FILE) || name.eq_ignore_ascii_case(APPROVED_FILES_FILE);
    listed && resolved.parent() == Some(local_dir)
}

/// True if `resolved` is the folder that holds the approval lists, or a folder above it.
/// Moving or deleting such a folder would replace or remove the lists along with it.
fn holds_approval_lists(resolved: &Path, local_dir: &Path) -> bool {
    local_dir.starts_with(resolved)
}

/// Refuse to move or delete the app's own data folder (or a folder above it).
fn refuse_app_folder(target: &Path, app: &AppHandle) -> Result<(), String> {
    if let Ok(dir) = app.path().app_local_data_dir() {
        let dir = canonical_dir(&dir).unwrap_or_else(|| lexically_resolve(&dir));
        if holds_approval_lists(target, &dir) {
            return Err("This folder belongs to the app and cannot be moved or deleted here.".to_string());
        }
    }
    Ok(())
}

/// Confine `requested` to a registered workspace root or the app-data dir.
/// Returns the resolved (canonical-where-possible) PathBuf to operate on, or an
/// error if the path escapes every allowed root.
fn confine(
    requested: &str,
    app: &AppHandle,
    roots: &State<WorkspaceRoots>,
) -> Result<PathBuf, String> {
    let req = PathBuf::from(requested);
    let resolved = resolve_for_check(&req)?;
    // The approval lists are Rust-owned. On systems where the app's local data folder is
    // also its data folder they would sit inside an allowed root, so they are refused here.
    if let Ok(dir) = app.path().app_local_data_dir() {
        let dir = canonical_dir(&dir).unwrap_or_else(|| lexically_resolve(&dir));
        if is_approval_list(&resolved, &dir) {
            return Err("This file belongs to the app and cannot be opened or changed here.".to_string());
        }
    }
    let allow = allowed_roots(app, roots);
    if path_within_roots(&resolved, &allow) {
        return Ok(resolved);
    }
    // A single file the user picked in a Rust open/save dialog (this session or earlier).
    // Exact match only: approving a file never approves its folder.
    let files = approved_files_path(app).map(|f| load_files_file(&f)).unwrap_or_default();
    if file_is_approved(&resolved, &files) {
        return Ok(resolved);
    }
    Err(format!(
        "This file was not opened with Open file in this app ({}). Use Open file to choose it again.",
        normalize(&resolved)
    ))
}

// ─── Approved workspace roots ─────────────────────────────────────
//
// A folder becomes a workspace root only when the USER picks it in the native
// folder dialog, opened here in Rust (fs_pick_workspace). The renderer cannot
// name a root: a path string from the WebView is never trusted to widen access.
// Picked roots are remembered in a Rust-owned file in the app LOCAL data dir so a
// previously opened workspace can be reopened after a restart without asking
// again; fs_forget_workspace removes one.

const APPROVED_ROOTS_FILE: &str = "workspace-roots.json";

/// The list lives in app_local_data_dir (confine() refuses it as a target), outside the fs plugin scope ($APPDATA)
/// and the app-data/app-config roots the custom fs_* commands allow, so renderer code cannot
/// rewrite it to approve a folder; the capability also denies it explicitly.
fn approved_roots_path(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_local_data_dir().ok().map(|d| d.join(APPROVED_ROOTS_FILE))
}

/// Read the remembered roots (missing, unreadable or corrupt file: none).
fn load_roots_file(path: &Path) -> HashSet<PathBuf> {
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str::<Vec<String>>(&s).ok())
        .map(|v| v.into_iter().map(PathBuf::from).collect())
        .unwrap_or_default()
}

fn save_roots_file(path: &Path, roots: &HashSet<PathBuf>) -> Result<(), String> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| format!("Cannot save workspace list: {e}"))?;
    }
    let mut list: Vec<String> = roots.iter().map(|r| r.to_string_lossy().to_string()).collect();
    list.sort();
    let json = serde_json::to_string_pretty(&list).map_err(|e| e.to_string())?;
    crate::app_state::write_atomic(path, json.as_bytes()).map_err(|e| format!("Cannot save workspace list: {e}"))
}

/// A root named by the renderer is usable only if the user picked it:
/// registered this session, or remembered from an earlier pick.
fn root_is_approved(root: &Path, registered: &HashSet<PathBuf>, remembered: &HashSet<PathBuf>) -> bool {
    registered.contains(root) || remembered.contains(root)
}

fn canonical_root(root_path: &str) -> Result<PathBuf, String> {
    let canonical = fs::canonicalize(PathBuf::from(root_path))
        .map_err(|e| format!("Cannot open workspace '{}': {}", root_path, e))?;
    if !canonical.is_dir() {
        return Err("Workspace root is not a directory".to_string());
    }
    Ok(canonical)
}

fn register_root(roots: &State<WorkspaceRoots>, canonical: PathBuf) -> Result<(), String> {
    roots
        .0
        .lock()
        .map_err(|_| "workspace root lock poisoned".to_string())?
        .insert(canonical);
    Ok(())
}

/// Open the native folder picker and make the chosen folder a workspace root.
/// Returns the folder (forward slashes), or None when the user cancels.
#[tauri::command]
pub async fn fs_pick_workspace(app: AppHandle, roots: State<'_, WorkspaceRoots>) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let picker = app.clone();
    let picked = tauri::async_runtime::spawn_blocking(move || picker.dialog().file().blocking_pick_folder())
        .await
        .map_err(|e| e.to_string())?;
    let Some(picked) = picked else { return Ok(None) };
    let path = picked.into_path().map_err(|e| e.to_string())?;
    let canonical = canonical_root(&path.to_string_lossy())?;
    register_root(&roots, canonical.clone())?;
    if let Some(file) = approved_roots_path(&app) {
        let _guard = LIST_WRITE.lock().map_err(|_| "list lock poisoned".to_string())?;
        let mut remembered = load_roots_file(&file);
        remembered.insert(canonical.clone());
        save_roots_file(&file, &remembered)?;
    }
    Ok(Some(normalize(&canonical)))
}

/// Forget a remembered workspace (it then needs the picker again).
#[tauri::command]
pub fn fs_forget_workspace(root_path: String, app: AppHandle, roots: State<WorkspaceRoots>) -> Result<(), String> {
    let canonical = fs::canonicalize(PathBuf::from(&root_path)).unwrap_or_else(|_| PathBuf::from(&root_path));
    if let Ok(mut set) = roots.0.lock() {
        set.remove(&canonical);
    }
    if let Some(file) = approved_roots_path(&app) {
        let _guard = LIST_WRITE.lock().map_err(|_| "list lock poisoned".to_string())?;
        let mut remembered = load_roots_file(&file);
        remembered.remove(&canonical);
        save_roots_file(&file, &remembered)?;
    }
    Ok(())
}

// ─── Approved single files ────────────────────────────────────────
//
// Files opened or saved outside a workspace are reached only through Rust
// dialogs (fs_pick_open_file / fs_pick_save_file). The picked file is stored,
// canonical, in a Rust-owned list in app_local_data_dir (outside every
// renderer-writable scope), so a recent file or a restored tab can be reopened
// after a restart, while a path string from the WebView never widens access.

const APPROVED_FILES_FILE: &str = "approved-files.json";
const MAX_APPROVED_FILES: usize = 2000;

fn approved_files_path(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_local_data_dir().ok().map(|d| d.join(APPROVED_FILES_FILE))
}

/// Remembered files, oldest first (missing, unreadable or corrupt file: none).
fn load_files_file(path: &Path) -> Vec<PathBuf> {
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str::<Vec<String>>(&s).ok())
        .map(|v| v.into_iter().map(PathBuf::from).collect())
        .unwrap_or_default()
}

/// Add `file` as the newest entry (moving it if present) and keep at most `cap`.
fn remember_file(list: &mut Vec<PathBuf>, file: PathBuf, cap: usize) {
    list.retain(|f| f != &file);
    list.push(file);
    if list.len() > cap {
        let extra = list.len() - cap;
        list.drain(0..extra);
    }
}

fn file_is_approved(resolved: &Path, files: &[PathBuf]) -> bool {
    files.iter().any(|f| f == resolved)
}

fn save_files_file(path: &Path, list: &[PathBuf]) -> Result<(), String> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| format!("Cannot save the file list: {e}"))?;
    }
    let v: Vec<String> = list.iter().map(|f| f.to_string_lossy().to_string()).collect();
    let json = serde_json::to_string_pretty(&v).map_err(|e| e.to_string())?;
    crate::app_state::write_atomic(path, json.as_bytes()).map_err(|e| format!("Cannot save the file list: {e}"))
}

/// Serialises read-modify-write of the Rust-owned lists (two picks at once must not lose one).
static LIST_WRITE: std::sync::Mutex<()> = std::sync::Mutex::new(());

fn approve_file(app: &AppHandle, file: PathBuf) -> Result<(), String> {
    let _guard = LIST_WRITE.lock().map_err(|_| "list lock poisoned".to_string())?;
    let Some(list_path) = approved_files_path(app) else { return Err("No app data folder".into()) };
    let mut list = load_files_file(&list_path);
    remember_file(&mut list, file, MAX_APPROVED_FILES);
    save_files_file(&list_path, &list)
}

#[derive(serde::Deserialize)]
pub struct DialogFilter {
    pub name: String,
    pub extensions: Vec<String>,
}

fn with_filters(
    mut b: tauri_plugin_dialog::FileDialogBuilder<tauri::Wry>,
    filters: &Option<Vec<DialogFilter>>,
) -> tauri_plugin_dialog::FileDialogBuilder<tauri::Wry> {
    if let Some(fs) = filters {
        for f in fs {
            let exts: Vec<&str> = f.extensions.iter().map(|e| e.as_str()).collect();
            b = b.add_filter(f.name.clone(), &exts);
        }
    }
    b
}

/// Open the native "open file" dialog; approve and return the chosen file (None = cancelled).
#[tauri::command]
pub async fn fs_pick_open_file(app: AppHandle, filters: Option<Vec<DialogFilter>>) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let picker = app.clone();
    let picked = tauri::async_runtime::spawn_blocking(move || with_filters(picker.dialog().file(), &filters).blocking_pick_file())
        .await
        .map_err(|e| e.to_string())?;
    let Some(picked) = picked else { return Ok(None) };
    let path = fs::canonicalize(picked.into_path().map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    if !path.is_file() {
        return Err("The chosen item is not a file".to_string());
    }
    approve_file(&app, path.clone())?;
    Ok(Some(normalize(&path)))
}

/// Open the native "save as" dialog; approve and return the chosen path (None = cancelled).
/// The file may not exist yet: its folder is canonicalized and the name re-appended.
#[tauri::command]
pub async fn fs_pick_save_file(
    app: AppHandle,
    default_name: Option<String>,
    filters: Option<Vec<DialogFilter>>,
) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let picker = app.clone();
    let picked = tauri::async_runtime::spawn_blocking(move || {
        let mut b = with_filters(picker.dialog().file(), &filters);
        if let Some(name) = default_name {
            b = b.set_file_name(name);
        }
        b.blocking_save_file()
    })
    .await
    .map_err(|e| e.to_string())?;
    let Some(picked) = picked else { return Ok(None) };
    let raw = picked.into_path().map_err(|e| e.to_string())?;
    let path = resolve_for_check(&raw)?;
    approve_file(&app, path.clone())?;
    Ok(Some(normalize(&path)))
}

fn build_tree(path: &Path) -> Result<FsTreeNode, String> {
    let mut count = 0;
    build_tree_at(path, 0, &mut count)
}

fn build_tree_at(path: &Path, depth: usize, count: &mut usize) -> Result<FsTreeNode, String> {
    if *count >= MAX_TREE_ENTRIES {
        return Err(format!("Workspace tree exceeds {} entries", MAX_TREE_ENTRIES));
    }
    *count += 1;
    let metadata = fs::symlink_metadata(path).map_err(|error| error.to_string())?;
    #[cfg(windows)]
    use std::os::windows::fs::MetadataExt;
    #[cfg(windows)]
    let is_link = metadata.file_type().is_symlink() || metadata.file_attributes() & 0x400 != 0;
    #[cfg(not(windows))]
    let is_link = metadata.file_type().is_symlink();
    let is_directory = metadata.is_dir() && !is_link;
    let mut children = Vec::new();

    if is_directory && depth < MAX_TREE_DEPTH {
        let mut entries: Vec<PathBuf> = fs::read_dir(path)
            .map_err(|error| error.to_string())?
            .filter_map(|entry| entry.ok().map(|value| value.path()))
            .filter(|entry_path| entry_path.file_name().map(|name| name != ".fluxslate").unwrap_or(true))
            .collect();

        entries.sort_by(|left, right| {
            let left_meta = fs::symlink_metadata(left).ok();
            let right_meta = fs::symlink_metadata(right).ok();
            match (
                left_meta.as_ref().map(|meta| meta.is_dir()).unwrap_or(false),
                right_meta.as_ref().map(|meta| meta.is_dir()).unwrap_or(false),
            ) {
                (true, false) => std::cmp::Ordering::Less,
                (false, true) => std::cmp::Ordering::Greater,
                _ => left
                    .file_name()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .to_lowercase()
                    .cmp(
                        &right
                            .file_name()
                            .unwrap_or_default()
                            .to_string_lossy()
                            .to_lowercase(),
                    ),
            }
        });

        for entry in entries {
            children.push(build_tree_at(&entry, depth + 1, count)?);
        }
    }

    Ok(FsTreeNode {
        children,
        is_directory,
        name: path
            .file_name()
            .map(|name| name.to_string_lossy().to_string())
            .unwrap_or_else(|| normalize(path)),
        path: normalize(path),
    })
}

#[cfg(test)]
mod build_tree_tests {
    use super::*;
    use std::env;

    fn temp_tree(tag: &str) -> PathBuf {
        let p = env::temp_dir().join(format!("fluxslate-tree-{}-{}-{}", tag, std::process::id(),
            std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
        fs::create_dir_all(&p).unwrap();
        p
    }

    #[test]
    fn build_tree_respects_max_depth() {
        let root = temp_tree("depth");
        let mut p = root.clone();
        for _ in 0..(MAX_TREE_DEPTH + 4) { p.push("d"); fs::create_dir(&p).unwrap(); }
        let tree = build_tree(&root).unwrap();
        let mut node = &tree;
        let mut depth = 0;
        while let Some(child) = node.children.first() { node = child; depth += 1; }
        assert_eq!(depth, MAX_TREE_DEPTH);
        fs::remove_dir_all(root).ok();
    }

    #[test]
    fn build_tree_stops_at_entry_cap() {
        let root = temp_tree("entries");
        for i in 0..(MAX_TREE_ENTRIES + 1) { fs::write(root.join(format!("f{}", i)), "").unwrap(); }
        let err = build_tree(&root).unwrap_err();
        assert!(err.contains(&format!("exceeds {} entries", MAX_TREE_ENTRIES)), "{}", err);
        fs::remove_dir_all(root).ok();
    }

    #[cfg(unix)]
    #[test]
    fn build_tree_does_not_descend_into_parent_symlink() {
        use std::os::unix::fs::symlink;
        let root = temp_tree("symlink");
        fs::create_dir(root.join("child")).unwrap();
        symlink(&root, root.join("child/back")).unwrap();
        let tree = build_tree(&root).unwrap();
        assert!(tree.children[0].children[0].children.is_empty());
        fs::remove_dir_all(root).ok();
    }

    #[cfg(windows)]
    #[test]
    fn build_tree_does_not_descend_into_ancestor_junction() {
        let root = temp_tree("junction");
        let child = root.join("child");
        fs::create_dir(&child).unwrap();
        let status = std::process::Command::new("cmd").args(["/c", "mklink", "/J"])
            .arg(child.join("back")).arg(&root).status();
        if !status.map(|s| s.success()).unwrap_or(false) { fs::remove_dir_all(root).ok(); return; }
        let tree = build_tree(&root).unwrap();
        assert!(tree.children[0].children[0].children.is_empty());
        fs::remove_dir_all(root).ok();
    }
}

#[tauri::command]
pub fn fs_list_tree(
    root_path: String,
    app: AppHandle,
    roots: State<WorkspaceRoots>,
) -> Result<Vec<FsTreeNode>, String> {
    // Only a folder the user picked (this session or earlier) can be listed.
    let root = canonical_root(&root_path)?;
    let registered = roots.0.lock().map(|s| s.clone()).unwrap_or_default();
    let remembered = approved_roots_path(&app).map(|f| load_roots_file(&f)).unwrap_or_default();
    if !root_is_approved(&root, &registered, &remembered) {
        return Err("This folder was not opened through Open folder. Choose it with Open folder to allow access.".to_string());
    }
    register_root(&roots, root.clone())?;

    let root_node = build_tree(&root)?;
    Ok(root_node.children)
}

#[tauri::command]
pub fn fs_read_file(
    path: String,
    app: AppHandle,
    roots: State<WorkspaceRoots>,
) -> Result<String, String> {
    let target = confine(&path, &app, &roots)?;
    fs::read_to_string(target).map_err(|error| error.to_string())
}

/// Read `target` as a UTF-8 string only if its on-disk size is `<= max_bytes`.
/// The size is checked via `metadata` BEFORE any read, so an oversized file is
/// never loaded into memory; returns `None` when it exceeds the cap.
fn read_capped(target: &Path, max_bytes: u64) -> Result<Option<String>, String> {
    let metadata = fs::metadata(target).map_err(|error| error.to_string())?;
    if metadata.len() > max_bytes {
        return Ok(None);
    }
    fs::read_to_string(target).map(Some).map_err(|error| error.to_string())
}

/// Size-gated sibling of `fs_read_file` for the Find-in-files corpus build. Stats
/// the confined target FIRST and refuses to read anything larger than `max_bytes`,
/// so a huge `.log`/`.csv`/dump in the workspace tree is skipped WITHOUT being read
/// into the process (the old path read the whole file, then discarded it in JS).
/// Returns `None` for oversized files. Routed through the SAME `confine()` guard as
/// every other `fs_*` command, so it carries identical workspace confinement.
#[tauri::command]
pub fn fs_read_file_capped(
    path: String,
    max_bytes: u64,
    app: AppHandle,
    roots: State<WorkspaceRoots>,
) -> Result<Option<String>, String> {
    let target = confine(&path, &app, &roots)?;
    read_capped(&target, max_bytes)
}

#[tauri::command]
pub fn fs_write_file(
    path: String,
    contents: String,
    app: AppHandle,
    roots: State<WorkspaceRoots>,
) -> Result<(), String> {
    let file_path = confine(&path, &app, &roots)?;
    if let Some(parent) = file_path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    fs::write(file_path, contents).map_err(|error| error.to_string())
}

/// Raw-bytes sibling of fs_read_file: the frontend detects the BOM and decodes
/// (UTF-8 / UTF-8 BOM / UTF-16 LE / BE) itself, so non-UTF-8 files still open.
#[tauri::command]
pub fn fs_read_file_bytes(
    path: String,
    app: AppHandle,
    roots: State<WorkspaceRoots>,
) -> Result<Vec<u8>, String> {
    let target = confine(&path, &app, &roots)?;
    fs::read(target).map_err(|error| error.to_string())
}

/// Raw-bytes sibling of fs_write_file: the frontend encodes the text (and any
/// BOM) itself, so saves honor the tab's chosen encoding.
#[tauri::command]
pub fn fs_write_file_bytes(
    path: String,
    contents: Vec<u8>,
    app: AppHandle,
    roots: State<WorkspaceRoots>,
) -> Result<(), String> {
    let file_path = confine(&path, &app, &roots)?;
    if let Some(parent) = file_path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    fs::write(file_path, contents).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn fs_create_dir(
    path: String,
    app: AppHandle,
    roots: State<WorkspaceRoots>,
) -> Result<(), String> {
    let target = confine(&path, &app, &roots)?;
    fs::create_dir_all(target).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn fs_move_path(
    source_path: String,
    destination_path: String,
    app: AppHandle,
    roots: State<WorkspaceRoots>,
) -> Result<(), String> {
    let source = confine(&source_path, &app, &roots)?;
    let destination = confine(&destination_path, &app, &roots)?;
    refuse_app_folder(&source, &app)?;
    refuse_app_folder(&destination, &app)?;
    if let Some(parent) = destination.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    fs::rename(source, destination).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn fs_delete_path(
    path: String,
    app: AppHandle,
    roots: State<WorkspaceRoots>,
) -> Result<(), String> {
    let target = confine(&path, &app, &roots)?;
    refuse_app_folder(&target, &app)?;
    let metadata = fs::metadata(&target).map_err(|error| error.to_string())?;
    if metadata.is_dir() {
        fs::remove_dir_all(target).map_err(|error| error.to_string())
    } else {
        fs::remove_file(target).map_err(|error| error.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::env;

    fn unique_dir(tag: &str) -> PathBuf {
        let base = env::temp_dir().join(format!(
            "fluxslate-confine-{}-{}-{}",
            tag,
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir_all(&base).unwrap();
        fs::canonicalize(&base).unwrap()
    }

    #[test]
    fn lexically_resolve_collapses_parent_dirs() {
        let p = lexically_resolve(Path::new("/root/a/../b/./c"));
        assert_eq!(p, PathBuf::from("/root/b/c"));
    }

    #[test]
    fn within_root_accepts_nested_and_self() {
        let root = unique_dir("within");
        let nested = root.join("sub").join("file.md");
        assert!(path_within_roots(&root, std::slice::from_ref(&root)));
        assert!(path_within_roots(&nested, std::slice::from_ref(&root)));
    }

    #[test]
    fn traversal_outside_root_is_resolved_outside() {
        // A `..` escape from inside the root must resolve to a path that is NOT
        // within the root, so confine() would reject it.
        let root = unique_dir("traversal");
        // Existing file inside root so resolve_for_check has a real ancestor.
        fs::write(root.join("inside.md"), "x").unwrap();
        let escape = format!("{}/../../etc/passwd", root.to_string_lossy());
        let resolved = resolve_for_check(Path::new(&escape)).unwrap();
        assert!(
            !path_within_roots(&resolved, std::slice::from_ref(&root)),
            "traversal target {:?} unexpectedly inside root {:?}",
            resolved,
            root
        );
        fs::remove_dir_all(&root).ok();
    }

    #[test]
    fn new_file_in_root_resolves_inside() {
        // A not-yet-existing file directly under the root must resolve inside it
        // (so create/write is allowed).
        let root = unique_dir("newfile");
        let target = root.join("brand-new.md");
        let resolved = resolve_for_check(&target).unwrap();
        assert!(path_within_roots(&resolved, std::slice::from_ref(&root)));
        fs::remove_dir_all(&root).ok();
    }

    #[test]
    fn read_capped_skips_oversize_and_reads_small() {
        let root = unique_dir("capped");
        let small = root.join("small.txt");
        fs::write(&small, "hello").unwrap();
        let big = root.join("big.txt");
        fs::write(&big, vec![b'a'; 2048]).unwrap();
        // Under the cap → content returned; over the cap → None (never read).
        assert_eq!(read_capped(&small, 1024).unwrap().as_deref(), Some("hello"));
        assert!(read_capped(&big, 1024).unwrap().is_none());
        fs::remove_dir_all(&root).ok();
    }

    #[test]
    fn unrelated_absolute_path_is_outside_root() {
        let root = unique_dir("unrelated");
        let other = unique_dir("other");
        let target = other.join("secret.md");
        let resolved = resolve_for_check(&target).unwrap();
        assert!(!path_within_roots(&resolved, std::slice::from_ref(&root)));
        fs::remove_dir_all(&root).ok();
        fs::remove_dir_all(&other).ok();
    }
}

#[cfg(test)]
mod approved_root_tests {
    use super::*;

    fn tmp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("fluxslate-roots-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        fs::canonicalize(&d).unwrap()
    }

    #[test]
    fn a_folder_the_user_never_picked_is_refused() {
        let picked = tmp("picked");
        let other = tmp("other");
        let registered: HashSet<PathBuf> = [picked.clone()].into_iter().collect();
        assert!(root_is_approved(&picked, &registered, &HashSet::new()));
        assert!(!root_is_approved(&other, &registered, &HashSet::new()), "a renderer-named folder must not become a root");
    }

    #[test]
    fn a_picked_folder_is_remembered_across_restarts() {
        let dir = tmp("cfg");
        let file = dir.join(APPROVED_ROOTS_FILE);
        let picked = tmp("ws");
        let set: HashSet<PathBuf> = [picked.clone()].into_iter().collect();
        save_roots_file(&file, &set).unwrap();
        let loaded = load_roots_file(&file);
        assert!(root_is_approved(&picked, &HashSet::new(), &loaded), "after a restart the remembered pick is accepted");
        assert!(load_roots_file(&dir.join("missing.json")).is_empty());
        fs::write(&file, "not json").unwrap();
        assert!(load_roots_file(&file).is_empty(), "a corrupt list approves nothing");
    }

    #[test]
    fn approval_lists_are_never_a_target() {
        let dir = Path::new("/data/app");
        assert!(is_approval_list(&dir.join(APPROVED_FILES_FILE), dir));
        assert!(is_approval_list(&dir.join(APPROVED_ROOTS_FILE), dir));
        assert!(is_approval_list(&dir.join("Approved-Files.JSON"), dir));
        assert!(is_approval_list(&dir.join("approved-files.json. "), dir));
        assert!(!is_approval_list(&dir.join("settings.json"), dir));
        assert!(holds_approval_lists(dir, dir));
        assert!(holds_approval_lists(Path::new("/data"), dir));
        assert!(!holds_approval_lists(&dir.join("notes"), dir));
        assert!(!holds_approval_lists(Path::new("/elsewhere"), dir));
        assert!(!is_approval_list(&dir.join("notes").join(APPROVED_FILES_FILE), dir));
        assert!(!is_approval_list(&Path::new("/elsewhere").join(APPROVED_FILES_FILE), dir));
    }

    #[test]
    fn confinement_still_denies_paths_outside_the_roots() {
        let root = tmp("confine");
        let outside = tmp("outside");
        assert!(path_within_roots(&root.join("a.md"), &[root.clone()]));
        assert!(!path_within_roots(&outside.join("a.md"), &[root.clone()]));
    }
}

#[cfg(test)]
mod approved_file_tests {
    use super::*;

    #[test]
    fn approving_a_file_does_not_approve_its_folder_or_siblings() {
        let dir = std::env::temp_dir().join(format!("fluxslate-files-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let dir = fs::canonicalize(&dir).unwrap();
        let picked = dir.join("a.md");
        fs::write(&picked, "x").unwrap();
        let picked = fs::canonicalize(&picked).unwrap();
        let list = vec![picked.clone()];
        assert!(file_is_approved(&picked, &list));
        assert!(!file_is_approved(&dir.join("b.md"), &list), "a sibling is not approved");
        assert!(!file_is_approved(&dir, &list), "the folder is not approved");
    }

    #[test]
    fn the_list_is_capped_oldest_out_and_moves_repeats_to_newest() {
        let mut list: Vec<PathBuf> = Vec::new();
        for i in 0..5 {
            remember_file(&mut list, PathBuf::from(format!("/f{i}")), 3);
        }
        assert_eq!(list, vec![PathBuf::from("/f2"), PathBuf::from("/f3"), PathBuf::from("/f4")]);
        remember_file(&mut list, PathBuf::from("/f2"), 3);
        assert_eq!(list.last(), Some(&PathBuf::from("/f2")));
        assert_eq!(list.len(), 3);
        assert_eq!(MAX_APPROVED_FILES, 2000);
    }

    #[test]
    fn the_list_survives_a_restart_and_a_corrupt_list_approves_nothing() {
        let dir = std::env::temp_dir().join(format!("fluxslate-files-cfg-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        let file = dir.join(APPROVED_FILES_FILE);
        save_files_file(&file, &[PathBuf::from("/x/a.md")]).unwrap();
        assert_eq!(load_files_file(&file), vec![PathBuf::from("/x/a.md")]);
        fs::write(&file, "{not json").unwrap();
        assert!(load_files_file(&file).is_empty());
    }
}
