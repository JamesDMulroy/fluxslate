#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

// WebView2 cache guard — a tauri.localhost HTTP cache written by a different
// build can serve the wrong frontend into this exe. Never run against another
// build's cache.
fn webview_cache_guard() {
    // Set this before any return: the no-disk-cache defense does not depend on
    // LOCALAPPDATA being present.
    if std::env::var_os("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").is_none() {
        std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "--disk-cache-size=1");
    }

    let local = match std::env::var("LOCALAPPDATA") {
        Ok(v) => std::path::PathBuf::from(v),
        Err(_) => return,
    };
    // MUST match `identifier` in tauri.conf.json.
    let app_dir = local.join("com.summitflux.fluxslate");
    let build_id = concat!(env!("CARGO_PKG_VERSION"), "+", env!("BUILD_FINGERPRINT"));
    purge_stale_webview_caches(&app_dir, build_id);
}

/// Drops the HTTP / service-worker caches when `build_id` does not match the
/// stored fingerprint marker, keeping cookies and localStorage intact.
fn purge_stale_webview_caches(app_dir: &std::path::Path, build_id: &str) {
    let marker = app_dir.join(".build-fingerprint");
    let matches = std::fs::read_to_string(&marker)
        .map(|s| s == build_id)
        .unwrap_or(false);
    if !matches {
        // Drop only the HTTP / service-worker caches; keep cookies and localStorage.
        // Service Worker lives under the profile dir (EBWebView\Default), like the
        // other two; the legacy top-level spelling is purged only to clean residue
        // from builds that shipped the pre-2026-08-10 shared snippet.
        let mut all_purged = true;
        for sub in [
            "EBWebView\\Default\\Cache",
            "EBWebView\\Default\\Code Cache",
            "EBWebView\\Default\\Service Worker",
            "EBWebView\\Service Worker",
        ] {
            all_purged &= remove_dir_or_absent(&app_dir.join(sub));
        }
        // Advance the marker only when every target is verifiably gone — a locked
        // cache dir (e.g. a lingering msedgewebview2.exe) must be retried on the
        // next launch, not recorded as purged.
        if all_purged {
            // Report a failed marker write (error kind only, no paths): the purge then simply runs
            // again on the next launch, which is safe.
            if let Err(e) = std::fs::create_dir_all(app_dir).and_then(|_| std::fs::write(&marker, build_id)) {
                eprintln!("FluxSlate: could not record the WebView cache marker ({:?}); the cache check runs again next launch.", e.kind());
            }
        }
    }
}

/// True when the directory was removed or was already absent.
fn remove_dir_or_absent(path: &std::path::Path) -> bool {
    match std::fs::remove_dir_all(path) {
        Ok(()) => true,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => true,
        Err(_) => false,
    }
}

fn main() {
    webview_cache_guard();
    fluxslate_lib::run()
}

#[cfg(test)]
mod tests {
    use super::purge_stale_webview_caches;

    fn unique_temp_dir(name: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "fluxslate-cache-guard-{}-{}-{}",
            name,
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap_or_default()
                .as_nanos()
        ));
        std::fs::create_dir_all(&dir).expect("create temp dir");
        dir
    }

    #[test]
    fn mismatch_purges_only_http_and_service_worker_caches() {
        let app_dir = unique_temp_dir("mismatch");
        let kept = [
            "EBWebView\\Default\\Cookies",
            "EBWebView\\Default\\Local Storage",
        ];
        let purged = [
            "EBWebView\\Default\\Cache",
            "EBWebView\\Default\\Code Cache",
            "EBWebView\\Default\\Service Worker",
            "EBWebView\\Service Worker",
        ];
        for sub in kept.iter().chain(purged.iter()) {
            let dir = app_dir.join(sub);
            std::fs::create_dir_all(&dir).expect("create fixture dir");
            std::fs::write(dir.join("payload.bin"), b"x").expect("write fixture file");
        }
        // Foreign build's marker — must trigger the purge.
        std::fs::write(app_dir.join(".build-fingerprint"), "0.0.0+foreign").expect("write marker");

        purge_stale_webview_caches(&app_dir, "0.2.1+thisbuild");

        for sub in purged {
            assert!(
                !app_dir.join(sub).exists(),
                "{sub} must be removed on fingerprint mismatch"
            );
        }
        for sub in kept {
            assert!(
                app_dir.join(sub).join("payload.bin").exists(),
                "{sub} must survive the purge"
            );
        }
        assert_eq!(
            std::fs::read_to_string(app_dir.join(".build-fingerprint")).expect("marker rewritten"),
            "0.2.1+thisbuild"
        );

        let _ = std::fs::remove_dir_all(&app_dir);
    }

    #[test]
    #[cfg(windows)]
    fn failed_purge_does_not_advance_marker() {
        use std::os::windows::fs::OpenOptionsExt;
        let app_dir = unique_temp_dir("locked");
        let cache = app_dir.join("EBWebView\\Default\\Cache");
        std::fs::create_dir_all(&cache).expect("create fixture dir");
        // share_mode(0): no sharing at all — remove_dir_all must fail while held.
        let hold = std::fs::OpenOptions::new()
            .create(true)
            .write(true)
            .share_mode(0)
            .open(cache.join("locked.bin"))
            .expect("open locked file");
        std::fs::write(app_dir.join(".build-fingerprint"), "0.0.0+foreign").expect("write marker");

        purge_stale_webview_caches(&app_dir, "0.2.1+thisbuild");

        assert_eq!(
            std::fs::read_to_string(app_dir.join(".build-fingerprint")).expect("marker readable"),
            "0.0.0+foreign",
            "a failed purge must NOT advance the marker — the next launch must retry"
        );

        drop(hold);
        let _ = std::fs::remove_dir_all(&app_dir);
    }

    #[test]
    fn matching_fingerprint_leaves_everything_untouched() {
        let app_dir = unique_temp_dir("match");
        let cache = app_dir.join("EBWebView\\Default\\Cache");
        std::fs::create_dir_all(&cache).expect("create fixture dir");
        std::fs::write(cache.join("payload.bin"), b"x").expect("write fixture file");
        std::fs::write(app_dir.join(".build-fingerprint"), "0.2.1+same").expect("write marker");

        purge_stale_webview_caches(&app_dir, "0.2.1+same");

        assert!(
            cache.join("payload.bin").exists(),
            "matching fingerprint must not purge caches"
        );

        let _ = std::fs::remove_dir_all(&app_dir);
    }
}
