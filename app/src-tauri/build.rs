fn main() {
    // Per-build fingerprint for the WebView2 cache guard. Release/reproducible
    // builds set SOURCE_DATE_EPOCH to a stable Unix timestamp derived from the
    // release source; local builds fall back to wall-clock time.
    //
    println!("cargo:rerun-if-env-changed=SOURCE_DATE_EPOCH");
    // Cargo caches build scripts, so without a trigger a new frontend build could
    // reuse the previous BUILD_FINGERPRINT. Watch the built frontend (frontendDist)
    // so any dist change refreshes the fingerprint (2026-08-10 review finding).
    println!("cargo:rerun-if-changed=../dist");
    let fingerprint = std::env::var("SOURCE_DATE_EPOCH")
        .ok()
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty() && value.parse::<u64>().is_ok())
        .unwrap_or_else(|| {
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap_or_default()
                .as_secs()
                .to_string()
        });
    println!("cargo:rustc-env=BUILD_FINGERPRINT={fingerprint}");
    tauri_build::build()
}
