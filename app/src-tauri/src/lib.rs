#![recursion_limit = "512"]

mod app_state;
mod api;
mod collab;
mod fs_commands;
mod webfetch;

use tauri::{Emitter, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

/// Fetch a URL's HTML content from the backend (bypasses CORS).
///
/// SSRF-hardened in `webfetch`: http(s) only, no embedded credentials, every
/// resolved address must be public (validated per redirect hop), and the
/// approved resolution is pinned for the connection.
#[tauri::command]
async fn fetch_url(url: String) -> Result<String, String> {
    webfetch::fetch_guarded(&url).await
}

/// Fetch an image through the same SSRF guard and return it as a data: URL
/// (PNG, JPEG, GIF, WebP or AVIF only, at most webfetch::MAX_IMAGE_BYTES).
/// Used to inline images from pasted HTML and to show a site's own favicon in a
/// link preview, so the WebView itself never contacts those hosts.
#[tauri::command]
async fn fetch_image(url: String) -> Result<String, String> {
    webfetch::fetch_image_data_url(&url).await
}

/// Open the FluxSlate download page in the user's browser ("Check for a newer version" in the
/// About panel). The URL is fixed here; nothing from the WebView is passed to the launcher, and the
/// app itself makes no web request. On Windows the launcher runs without a console window.
#[tauri::command]
fn open_download_page() -> Result<(), String> {
    const URL: &str = "https://jamesmulroy.com/git/#fluxslate";
    #[cfg(target_os = "windows")]
    let spawned = {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        std::process::Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", URL])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
    };
    #[cfg(target_os = "macos")]
    let spawned = std::process::Command::new("open").arg(URL).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let spawned = std::process::Command::new("xdg-open").arg(URL).spawn();
    spawned.map(|_| ()).map_err(|_| "Could not open the browser. The download page is https://jamesmulroy.com/git/#fluxslate".to_string())
}

pub fn run() {
    tauri::Builder::default()
        .manage(app_state::AppStates::default())
        .manage(fs_commands::WorkspaceRoots::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            app_state::app_state_get,
            app_state::app_state_set,
            app_state::app_state_take_notice,
            fetch_url,
            fetch_image,
            open_download_page,
            fs_commands::fs_pick_workspace,
            fs_commands::fs_pick_open_file,
            fs_commands::fs_pick_save_file,
            fs_commands::fs_forget_workspace,
            fs_commands::fs_list_tree,
            fs_commands::fs_read_file,
            fs_commands::fs_read_file_capped,
            fs_commands::fs_read_file_bytes,
            fs_commands::fs_write_file,
            fs_commands::fs_write_file_bytes,
            fs_commands::fs_create_dir,
            fs_commands::fs_move_path,
            fs_commands::fs_delete_path,
            api::api_start,
            api::api_stop,
            api::api_status,
            api::api_respond,
            api::get_api_token,
        ])
        .setup(|app| {
            // Set window icon explicitly (needed for decorations: false)
            if let Some(window) = app.get_webview_window("main") {
                let icon_bytes = include_bytes!("../icons/icon.png");
                if let Ok(icon) = tauri::image::Image::from_bytes(icon_bytes) {
                    let _ = window.set_icon(icon);
                }
            }
            // The embedded collaboration WebSocket server (127.0.0.1:18436)
            // is OPT-IN. It is OFF by default; it only starts when the
            // FLUXSLATE_COLLAB environment variable is set to a truthy value
            // (1/true/yes/on), mirroring the FLUXSLATE_API pattern below.
            let collab_enabled = std::env::var("FLUXSLATE_COLLAB")
                .map(|v| matches!(v.trim().to_ascii_lowercase().as_str(), "1" | "true" | "yes" | "on"))
                .unwrap_or(false);
            if collab_enabled {
                tauri::async_runtime::spawn(collab::start_collab_server());
            }

            // The embedded REST API server (127.0.0.1:18425, X-Api-Token gated) is
            // OPT-IN. It is OFF by default; it only auto-starts when the FLUXSLATE_API
            // environment variable is set to a truthy value (1/true/yes/on). When off,
            // the frontend can still start it on demand via the api_start IPC command.
            let api_enabled = std::env::var("FLUXSLATE_API")
                .map(|v| matches!(v.trim().to_ascii_lowercase().as_str(), "1" | "true" | "yes" | "on"))
                .unwrap_or(false);
            if api_enabled {
                let api_app = app.handle().clone();
                tauri::async_runtime::spawn(async move {
                    if let Err(e) = api::api_start(None, api_app).await {
                        eprintln!("Failed to start API server: {}", e);
                    }
                });
            }

            // Register global shortcut Ctrl+Shift+Space for Quick Capture
            let app_handle = app.handle().clone();
            if let Err(e) = app.global_shortcut().on_shortcut("Ctrl+Shift+Space", move |_app, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    if let Some(win) = app_handle.get_webview_window("main") {
                        let _ = win.emit("quick-capture-open", ());
                        let _ = win.show();
                        let _ = win.set_focus();
                    }
                }
            }) {
                eprintln!("Failed to register global shortcut: {}", e);
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
