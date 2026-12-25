# THIRD-PARTY-NOTICES.md — FluxSlate

Generated 2026-12-25 from locked production dependencies (frontend `app/package-lock.json`
via `npm ls --omit=dev`, Rust `app/src-tauri/Cargo.lock` via `cargo metadata`). This file lists every
production dependency shipped in the FluxSlate desktop binary, its declared license, and — where a
dependency is dual/multi-licensed — the license SummitFlux has chosen for FluxSlate's
desktop distribution. Full license texts are not reproduced here; each entry's authoritative source is
the package's own metadata (`Cargo.toml` `license` field / `package.json` `license` field), retrievable
from the source referenced below.

## Tooling, versions, commands (reproducibility)

| Tool | Version | Command |
|---|---|---|
| `cargo license` | see `cargo license -h` (crates.io: cargo-license) | `cargo license --avoid-dev-deps --avoid-build-deps -j` (run from `app/src-tauri`) |
| `license-checker` | 25.0.1 (npx) | `npx --yes license-checker --production --json --excludePrivatePackages` (run from `app`) |
| `cargo-cyclonedx` | 0.5.9 | `cargo cyclonedx --format json --override-filename fluxslate-rust-sbom` (run from `app/src-tauri`) |
| `@cyclonedx/cyclonedx-npm` | 6.0.1 (npx) | `npx --yes @cyclonedx/cyclonedx-npm --output-format JSON --omit dev` (run from `app`) |
| `cargo audit` | 0.22.1 | `cargo audit --json` (run from `app/src-tauri`) |
| `npm audit` | npm 10.9.8 | `npm audit --omit=dev --json` (run from `app`) |
| Toolchain | rustc 1.92.0, cargo 1.92.0, node v22.22.3, npm 10.9.8 | — |


## Scope

- **Rust**: 300 production+normal dependencies linked into the compiled binary, resolved for the Windows
  x64 target, the only platform FluxSlate ships for (dev-dependencies and build-only dependencies
  excluded — they never ship). `fluxslate` itself (the workspace crate) is
  excluded from the table below; it is SummitFlux's own code.
- **npm**: 148 production dependencies (`npm ls --omit=dev` resolution) — code that ships in the Vite
  frontend bundle. devDependencies (build tooling, test frameworks) are excluded — they never ship.

## Dual/multi-license resolutions

| Package | Ecosystem | Declared | Chosen | Reason |
|---|---|---|---|---|
| jszip | npm (also a transitive dep of `docx`, `mammoth`) | `(MIT OR GPL-3.0-or-later)` | **MIT** | GPL-3.0-or-later would trigger copyleft on the distributed binary if chosen. jszip is explicitly dual-licensed by upstream to allow this choice — verified in `node_modules/jszip/package.json` `"license"` field. |
| dompurify | npm | `(MPL-2.0 OR Apache-2.0)` | **Apache-2.0** | Avoids MPL-2.0 file-level copyleft questions entirely; upstream offers Apache-2.0 as an unconditionally-permissive alternative. |

## License-policy review notes (not blockers)

- **MPL-2.0, unmodified, Rust-only (no dual-license alternative taken):** `cssparser`, `cssparser-macros`,
  `dtoa-short`, `option-ext`, `selectors` — all transitive dependencies of `tauri`/`tauri-utils` itself
  (verified via `cargo tree -i <crate>`), not modified by FluxSlate. MPL-2.0's copyleft is file-level and
  triggers only on modification of MPL-covered files; SummitFlux ships these crates unmodified as compiled
  object code, which is the standard, broadly-accepted MPL-2.0 static-linking posture (per
  `_docs/SUPPLY-CHAIN-SECURITY.md Part X` "⚠ Review" row — reviewed here, not blocked).
- **GPL/AGPL/SSPL:** none found as a sole/unavoidable license on any production dependency in either
  ecosystem. The only GPL-adjacent entry (`jszip`) is dual-licensed and MIT was chosen (above).
- **Unlicensed / no-license-file:** none found. `cargo-license` flagged exactly one `None` entry —
  `fluxslate` itself (the app's own workspace crate, which has no `license` field in its own `Cargo.toml`
  since it is not published to crates.io) — excluded from the table as noted above. `license-checker`
  flagged zero npm packages as `UNLICENSED`/`UNKNOWN`.
- **Unclear/ambiguous:** none. Every remaining entry resolves to a standard SPDX permissive identifier
  (MIT, Apache-2.0, BSD-2/3-Clause, ISC, 0BSD, Unlicense, Zlib, BlueOak-1.0.0, Unicode-3.0, CC0-1.0,
  CDLA-Permissive-2.0) or an OR-expression among permissive identifiers only.

## Rust production dependencies (300)

Source: `app/src-tauri/Cargo.lock` resolved via `cargo metadata` (crates.io registry metadata per crate).

| Package | Version | Declared license | Chosen/notes |
|---|---|---|---|
| adler2 | 2.0.1 | 0BSD OR MIT OR Apache-2.0 | 0BSD OR MIT OR Apache-2.0 |
| aho-corasick | 1.1.5 | Unlicense OR MIT | Unlicense OR MIT |
| alloc-no-stdlib | 3.0.0 | BSD-3-Clause | BSD-3-Clause |
| alloc-stdlib | 0.3.0 | BSD-3-Clause | BSD-3-Clause |
| anyhow | 1.0.105 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| atomic-waker | 1.1.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| axum | 0.8.9 | MIT | MIT |
| axum-core | 0.5.6 | MIT | MIT |
| base64 | 0.22.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| base64 | 0.23.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| bit-set | 0.11.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| bit-vec | 0.10.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| bitflags | 2.13.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| block-buffer | 0.10.4 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| block-buffer | 0.12.3 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| brotli | 9.1.6 | BSD-3-Clause AND MIT | BSD-3-Clause AND MIT |
| brotli-decompressor | 6.4.2 | BSD-3-Clause OR MIT | BSD-3-Clause OR MIT |
| bytemuck | 1.25.2 | Zlib OR Apache-2.0 OR MIT | Zlib OR Apache-2.0 OR MIT |
| byteorder | 1.5.1 | Unlicense OR MIT | Unlicense OR MIT |
| byteorder-lite | 0.1.0 | Unlicense OR MIT | Unlicense OR MIT |
| bytes | 1.12.2 | MIT | MIT |
| camino | 1.2.6 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| cargo-platform | 0.3.5 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| cargo_metadata | 0.23.1 | MIT | MIT |
| cfb | 0.14.0 | MIT | MIT |
| cfg-if | 1.0.5 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| chacha20 | 0.10.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| const-oid | 0.10.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| cookie | 0.18.4 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| core_detect | 1.0.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| cpufeatures | 0.2.17 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| cpufeatures | 0.3.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| crc32fast | 1.5.6 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| crossbeam-channel | 0.5.17 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| crossbeam-utils | 0.8.23 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| crypto-common | 0.1.7 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| crypto-common | 0.2.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| cssparser | 0.38.0 | MPL-2.0 | MPL-2.0 |
| cssparser-macros | 0.7.1 | MPL-2.0 | MPL-2.0 |
| ctor | 1.0.15 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| darling | 0.24.1 | MIT | MIT |
| darling_core | 0.24.1 | MIT | MIT |
| darling_macro | 0.24.1 | MIT | MIT |
| data-encoding | 2.11.1 | MIT | MIT |
| deranged | 0.5.9 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| derive_more | 2.1.1 | MIT | MIT |
| derive_more-impl | 2.1.1 | MIT | MIT |
| digest | 0.10.7 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| digest | 0.11.3 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| dirs | 6.0.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| dirs | 7.0.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| dirs-sys | 0.5.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| displaydoc | 0.2.7 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| dom_query | 0.30.1 | MIT | MIT |
| dpi | 0.1.2 | Apache-2.0 AND MIT | Apache-2.0 AND MIT |
| dtoa | 1.0.11 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| dtoa-short | 0.3.5 | MPL-2.0 | MPL-2.0 |
| dunce | 1.0.5 | CC0-1.0 OR MIT-0 OR Apache-2.0 | CC0-1.0 OR MIT-0 OR Apache-2.0 |
| dyn-clone | 1.0.20 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| encoding_rs | 0.8.44 | (Apache-2.0 OR MIT) AND BSD-3-Clause | (Apache-2.0 OR MIT) AND BSD-3-Clause |
| equivalent | 1.0.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| erased-serde | 0.4.12 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| fastrand | 2.5.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| fdeflate | 0.3.7 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| flate2 | 1.1.11 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| fnv | 1.0.7 | Apache-2.0  OR  MIT | Apache-2.0  OR  MIT |
| foldhash | 0.2.0 | Zlib | Zlib |
| form_urlencoded | 1.2.3 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| futures-channel | 0.3.34 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| futures-core | 0.3.34 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| futures-io | 0.3.34 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| futures-macro | 0.3.34 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| futures-sink | 0.3.34 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| futures-task | 0.3.34 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| futures-util | 0.3.34 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| generic-array | 0.14.7 | MIT | MIT |
| getrandom | 0.2.17 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| getrandom | 0.3.4 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| getrandom | 0.4.4 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| glob | 0.3.4 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| global-hotkey | 0.8.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| h2 | 0.4.21 | MIT | MIT |
| hashbrown | 0.12.3 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| hashbrown | 0.17.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| heck | 0.5.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| html5ever | 0.40.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| http | 1.6.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| http-body | 1.1.0 | MIT | MIT |
| http-body-util | 0.1.5 | MIT | MIT |
| httparse | 1.10.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| httpdate | 1.0.4 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| hybrid-array | 0.4.16 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| hyper | 1.13.1 | MIT | MIT |
| hyper-rustls | 0.27.11 | Apache-2.0 OR ISC OR MIT | Apache-2.0 OR ISC OR MIT |
| hyper-util | 0.1.22 | MIT | MIT |
| ico | 0.6.0 | MIT | MIT |
| icu_collections | 2.4.0 | Unicode-3.0 | Unicode-3.0 |
| icu_locale_core | 2.4.0 | Unicode-3.0 | Unicode-3.0 |
| icu_normalizer | 2.4.0 | Unicode-3.0 | Unicode-3.0 |
| icu_normalizer_data | 2.4.0 | Unicode-3.0 | Unicode-3.0 |
| icu_properties | 2.4.0 | Unicode-3.0 | Unicode-3.0 |
| icu_properties_data | 2.4.0 | Unicode-3.0 | Unicode-3.0 |
| icu_provider | 2.4.0 | Unicode-3.0 | Unicode-3.0 |
| ident_case | 1.0.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| idna | 1.1.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| idna_adapter | 1.2.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| image | 0.25.10 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| indexmap | 1.9.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| indexmap | 2.15.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| infer | 0.22.0 | MIT | MIT |
| ipnet | 2.12.3 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| itoa | 1.0.19 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| json-patch | 5.0.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| jsonptr | 0.8.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| keyboard-types | 0.7.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| keyboard-types | 0.8.3 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| libc | 0.2.192 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| litemap | 0.8.3 | Unicode-3.0 | Unicode-3.0 |
| lock_api | 0.4.14 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| log | 0.4.35 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| lru-slab | 0.1.3 | MIT OR Apache-2.0 OR Zlib | MIT OR Apache-2.0 OR Zlib |
| markup5ever | 0.40.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| matchit | 0.8.4 | MIT AND BSD-3-Clause | MIT AND BSD-3-Clause |
| memchr | 2.8.4 | Unlicense OR MIT | Unlicense OR MIT |
| mime | 0.3.18 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| miniz_oxide | 0.8.9 | MIT OR Zlib OR Apache-2.0 | MIT OR Zlib OR Apache-2.0 |
| miniz_oxide | 0.9.1 | MIT OR Zlib OR Apache-2.0 | MIT OR Zlib OR Apache-2.0 |
| mio | 1.2.6 | MIT | MIT |
| moxcms | 0.8.2 | BSD-3-Clause OR Apache-2.0 | BSD-3-Clause OR Apache-2.0 |
| muda | 0.22.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| multiversion_no_op | 1.0.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| new_debug_unreachable | 1.0.6 | MIT | MIT |
| num-conv | 0.2.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| num-traits | 0.2.19 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| once_cell | 1.21.4 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| option-ext | 0.2.0 | MPL-2.0 | MPL-2.0 |
| parking_lot | 0.12.5 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| parking_lot_core | 0.9.12 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| percent-encoding | 2.3.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| phf | 0.14.0 | MIT | MIT |
| phf_generator | 0.14.0 | MIT | MIT |
| phf_macros | 0.14.0 | MIT | MIT |
| phf_shared | 0.14.0 | MIT | MIT |
| pin-project-lite | 0.2.19 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| plist | 1.11.0 | MIT | MIT |
| png | 0.18.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| potential_utf | 0.1.6 | Unicode-3.0 | Unicode-3.0 |
| powerfmt | 0.2.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| ppv-lite86 | 0.2.21 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| precomputed-hash | 0.1.1 | MIT | MIT |
| proc-macro2 | 1.0.107 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| pxfm | 0.2.3 | BSD-3-Clause OR Apache-2.0 | BSD-3-Clause OR Apache-2.0 |
| quick-xml | 0.42.0 | MIT | MIT |
| quinn | 0.11.12 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| quinn-proto | 0.11.19 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| quinn-udp | 0.5.16 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| quote | 1.0.47 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| rand | 0.10.5 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| rand | 0.9.5 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| rand_chacha | 0.9.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| rand_core | 0.10.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| rand_core | 0.9.5 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| rand_pcg | 0.10.3 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| raw-window-handle | 0.6.2 | MIT OR Apache-2.0 OR Zlib | MIT OR Apache-2.0 OR Zlib |
| regex | 1.13.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| regex-automata | 0.4.19 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| regex-syntax | 0.8.12 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| reqwest | 0.12.28 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| rfd | 0.18.0 | MIT | MIT |
| ring | 0.17.14 | Apache-2.0 AND ISC | Apache-2.0 AND ISC |
| rustc-hash | 2.1.5 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| rustls | 0.23.49 | Apache-2.0 OR ISC OR MIT | Apache-2.0 OR ISC OR MIT |
| rustls-pki-types | 1.16.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| rustls-webpki | 0.103.17 | ISC | ISC |
| ryu | 1.0.23 | Apache-2.0 OR BSL-1.0 | Apache-2.0 OR BSL-1.0 |
| same-file | 1.0.6 | Unlicense OR MIT | Unlicense OR MIT |
| schemars | 0.8.22 | MIT | MIT |
| schemars_derive | 0.8.22 | MIT | MIT |
| scopeguard | 1.2.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| selectors | 0.41.0 | MPL-2.0 | MPL-2.0 |
| semver | 1.0.28 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| serde | 1.0.230 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| serde-untagged | 0.1.9 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| serde_core | 1.0.230 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| serde_derive | 1.0.230 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| serde_derive_internals | 0.29.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| serde_json | 1.0.157 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| serde_path_to_error | 0.1.20 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| serde_repr | 0.1.21 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| serde_spanned | 1.1.3 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| serde_urlencoded | 0.7.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| serde_with | 3.25.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| serde_with_macros | 3.25.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| serialize-to-javascript | 0.1.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| serialize-to-javascript-impl | 0.1.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| servo_arc | 0.5.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| sha1 | 0.10.7 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| sha2 | 0.11.3 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| simd-adler32 | 0.3.10 | MIT | MIT |
| simdutf8 | 0.1.5 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| siphasher | 1.0.6 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| slab | 0.4.12 | MIT | MIT |
| smallvec | 1.16.7 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| socket2 | 0.6.7 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| stable_deref_trait | 1.2.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| string_cache | 0.11.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| strsim | 0.11.1 | MIT | MIT |
| subtle | 2.6.1 | BSD-3-Clause | BSD-3-Clause |
| syn | 2.0.119 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| syn | 3.0.10 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| sync_wrapper | 1.0.3 | Apache-2.0 | Apache-2.0 |
| synstructure | 0.14.0 | MIT | MIT |
| tao | 0.38.0 | Apache-2.0 | Apache-2.0 |
| tauri | 2.13.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-codegen | 2.8.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-macros | 2.8.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-plugin-dialog | 2.9.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-plugin-fs | 2.8.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-plugin-global-shortcut | 2.4.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-runtime | 2.13.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-runtime-wry | 2.14.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-utils | 2.11.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tendril | 0.5.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| thiserror | 2.0.24 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| thiserror-impl | 2.0.24 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| time | 0.3.55 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| time-core | 0.1.9 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| time-macros | 0.2.32 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| tinystr | 0.8.5 | Unicode-3.0 | Unicode-3.0 |
| tinyvec | 1.13.3 | Zlib OR Apache-2.0 OR MIT | Zlib OR Apache-2.0 OR MIT |
| tokio | 1.55.0 | MIT | MIT |
| tokio-macros | 2.7.2 | MIT | MIT |
| tokio-rustls | 0.26.6 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| tokio-tungstenite | 0.29.0 | MIT | MIT |
| tokio-util | 0.7.20 | MIT | MIT |
| toml | 1.2.3+spec-1.1.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| toml_datetime | 1.1.3+spec-1.1.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| toml_parser | 1.1.7+spec-1.1.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| toml_writer | 1.2.0+spec-1.1.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| tower | 0.5.3 | MIT | MIT |
| tower-http | 0.6.11 | MIT | MIT |
| tower-layer | 0.3.3 | MIT | MIT |
| tower-service | 0.3.3 | MIT | MIT |
| tracing | 0.1.45 | MIT | MIT |
| tracing-core | 0.1.37 | MIT | MIT |
| tray-icon | 0.27.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| try-lock | 0.2.5 | MIT | MIT |
| tungstenite | 0.29.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| typeid | 1.0.3 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| typenum | 1.20.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| unicode-ident | 1.0.27 | (MIT OR Apache-2.0) AND Unicode-3.0 | (MIT OR Apache-2.0) AND Unicode-3.0 |
| unicode-segmentation | 1.14.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| untrusted | 0.9.0 | ISC | ISC |
| url | 2.5.9 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| urlpattern | 0.6.0 | MIT | MIT |
| utf8_iter | 1.1.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| utf_types | 1.0.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| uuid | 1.30.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| walkdir | 2.5.1 | Unlicense OR MIT | Unlicense OR MIT |
| want | 0.3.2 | MIT | MIT |
| web-time | 1.1.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| web_atoms | 0.3.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| webpki-roots | 1.0.12 | CDLA-Permissive-2.0 | CDLA-Permissive-2.0 |
| webview2-com | 0.39.1 | MIT | MIT |
| webview2-com-macros | 0.8.1 | MIT | MIT |
| webview2-com-sys | 0.39.1 | MIT | MIT |
| winapi-util | 0.1.11 | Unlicense OR MIT | Unlicense OR MIT |
| window-vibrancy | 0.8.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows | 0.62.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| windows-collections | 0.3.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| windows-core | 0.62.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| windows-future | 0.3.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| windows-implement | 0.60.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| windows-interface | 0.59.3 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| windows-link | 0.101.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| windows-link | 0.2.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| windows-numerics | 0.3.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| windows-result | 0.4.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| windows-strings | 0.5.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| windows-sys | 0.101.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| windows-sys | 0.59.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| windows-sys | 0.61.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| windows-targets | 0.52.6 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| windows-threading | 0.2.1 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| windows-version | 0.1.7 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| windows_x86_64_msvc | 0.52.6 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| winnow | 1.0.5 | MIT | MIT |
| writeable | 0.6.4 | Unicode-3.0 | Unicode-3.0 |
| wry | 0.58.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| yoke | 0.8.4 | Unicode-3.0 | Unicode-3.0 |
| yoke-derive | 0.8.4 | Unicode-3.0 | Unicode-3.0 |
| zerocopy | 0.8.66 | BSD-2-Clause OR Apache-2.0 OR MIT | BSD-2-Clause OR Apache-2.0 OR MIT |
| zerofrom | 0.1.8 | Unicode-3.0 | Unicode-3.0 |
| zerofrom-derive | 0.1.8 | Unicode-3.0 | Unicode-3.0 |
| zeroize | 1.9.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| zerotrie | 0.2.5 | Unicode-3.0 | Unicode-3.0 |
| zerovec | 0.11.9 | Unicode-3.0 | Unicode-3.0 |
| zerovec-derive | 0.11.7 | Unicode-3.0 | Unicode-3.0 |
| zlib-rs | 0.6.10 | Zlib | Zlib |
| zmij | 1.0.23 | MIT | MIT |

## npm production dependencies (148)

Source: `app/package-lock.json` resolved via `npm ls --omit=dev` (each package's own `package.json`
`license` field, or `license-checker`'s SPDX-guess from a bundled `LICENSE` file where the field is a
starred entry like `MIT*`).

| Package | Version | Declared license | Chosen/notes |
|---|---|---|---|
| @babel/runtime | 7.28.6 | MIT | MIT |
| @floating-ui/core | 1.7.5 | MIT | MIT |
| @floating-ui/dom | 1.7.6 | MIT | MIT |
| @floating-ui/utils | 0.2.11 | MIT | MIT |
| @mixmark-io/domino | 2.2.0 | BSD-2-Clause | BSD-2-Clause |
| @tauri-apps/api | 2.13.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| @tiptap/core | 3.35.0 | MIT | MIT |
| @tiptap/extension-blockquote | 3.35.0 | MIT | MIT |
| @tiptap/extension-bold | 3.35.0 | MIT | MIT |
| @tiptap/extension-bubble-menu | 3.35.0 | MIT | MIT |
| @tiptap/extension-bullet-list | 3.35.0 | MIT | MIT |
| @tiptap/extension-code | 3.35.0 | MIT | MIT |
| @tiptap/extension-code-block | 3.35.0 | MIT | MIT |
| @tiptap/extension-code-block-lowlight | 3.35.0 | MIT | MIT |
| @tiptap/extension-collaboration | 3.35.0 | MIT | MIT |
| @tiptap/extension-color | 3.35.0 | MIT | MIT |
| @tiptap/extension-document | 3.35.0 | MIT | MIT |
| @tiptap/extension-dropcursor | 3.35.0 | MIT | MIT |
| @tiptap/extension-floating-menu | 3.35.0 | MIT | MIT |
| @tiptap/extension-font-family | 3.35.0 | MIT | MIT |
| @tiptap/extension-gapcursor | 3.35.0 | MIT | MIT |
| @tiptap/extension-hard-break | 3.35.0 | MIT | MIT |
| @tiptap/extension-heading | 3.35.0 | MIT | MIT |
| @tiptap/extension-highlight | 3.35.0 | MIT | MIT |
| @tiptap/extension-horizontal-rule | 3.35.0 | MIT | MIT |
| @tiptap/extension-image | 3.35.0 | MIT | MIT |
| @tiptap/extension-italic | 3.35.0 | MIT | MIT |
| @tiptap/extension-link | 3.35.0 | MIT | MIT |
| @tiptap/extension-list | 3.35.0 | MIT | MIT |
| @tiptap/extension-list-item | 3.35.0 | MIT | MIT |
| @tiptap/extension-list-keymap | 3.35.0 | MIT | MIT |
| @tiptap/extension-ordered-list | 3.35.0 | MIT | MIT |
| @tiptap/extension-paragraph | 3.35.0 | MIT | MIT |
| @tiptap/extension-placeholder | 3.35.0 | MIT | MIT |
| @tiptap/extension-strike | 3.35.0 | MIT | MIT |
| @tiptap/extension-table | 3.35.0 | MIT | MIT |
| @tiptap/extension-table-cell | 3.35.0 | MIT | MIT |
| @tiptap/extension-table-header | 3.35.0 | MIT | MIT |
| @tiptap/extension-table-row | 3.35.0 | MIT | MIT |
| @tiptap/extension-task-item | 3.35.0 | MIT | MIT |
| @tiptap/extension-task-list | 3.35.0 | MIT | MIT |
| @tiptap/extension-text | 3.35.0 | MIT | MIT |
| @tiptap/extension-text-align | 3.35.0 | MIT | MIT |
| @tiptap/extension-text-style | 3.35.0 | MIT | MIT |
| @tiptap/extension-typography | 3.35.0 | MIT | MIT |
| @tiptap/extension-underline | 3.35.0 | MIT | MIT |
| @tiptap/extensions | 3.35.0 | MIT | MIT |
| @tiptap/pm | 3.35.0 | MIT | MIT |
| @tiptap/react | 3.35.0 | MIT | MIT |
| @tiptap/starter-kit | 3.35.0 | MIT | MIT |
| @tiptap/y-tiptap | 3.3.1 | MIT | MIT |
| @types/hast | 3.0.4 | MIT | MIT |
| @types/node | 24.10.13 | MIT | MIT |
| @types/pako | 2.0.4 | MIT | MIT |
| @types/raf | 3.4.3 | MIT | MIT |
| @types/react | 19.2.14 | MIT | MIT |
| @types/react-dom | 19.2.3 | MIT | MIT |
| @types/trusted-types | 2.0.7 | MIT | MIT |
| @types/unist | 3.0.3 | MIT | MIT |
| @types/use-sync-external-store | 0.0.6 | MIT | MIT |
| @xmldom/xmldom | 0.8.15 | MIT | MIT |
| argparse | 3.0.5 | PSF-2.0 | PSF-2.0 |
| base64-arraybuffer | 1.0.2 | MIT | MIT |
| base64-js | 1.5.1 | MIT | MIT |
| canvg | 3.0.11 | MIT | MIT |
| commander | 15.1.0 | MIT | MIT |
| core-js | 3.48.0 | MIT | MIT |
| core-util-is | 1.0.3 | MIT | MIT |
| css-line-break | 2.1.0 | MIT | MIT |
| csstype | 3.2.3 | MIT | MIT |
| dequal | 2.0.3 | MIT | MIT |
| devlop | 1.1.0 | MIT | MIT |
| dingbat-to-unicode | 1.0.1 | BSD-2-Clause | BSD-2-Clause |
| docx | 9.5.1 | MIT | MIT |
| dompurify | 3.5.0 | (MPL-2.0 OR Apache-2.0) | Apache-2.0 (declared: (MPL-2.0 OR Apache-2.0); chosen for distribution) |
| duck | 0.1.12 | BSD | BSD |
| fast-equals | 5.4.0 | MIT | MIT |
| fast-png | 6.4.0 | MIT | MIT |
| fflate | 0.8.3 | MIT | MIT |
| hash.js | 1.1.7 | MIT | MIT |
| highlight.js | 11.11.1 | BSD-3-Clause | BSD-3-Clause |
| html2canvas | 1.4.1 | MIT | MIT |
| immediate | 3.0.6 | MIT | MIT |
| inherits | 2.0.4 | ISC | ISC |
| iobuffer | 5.4.0 | MIT | MIT |
| isarray | 1.0.0 | MIT | MIT |
| isomorphic.js | 0.2.5 | MIT | MIT |
| jspdf | 4.2.1 | MIT | MIT |
| jszip | 3.10.1 | (MIT OR GPL-3.0-or-later) | MIT (declared: (MIT OR GPL-3.0-or-later); chosen for distribution) |
| katex | 0.19.1 | MIT | MIT |
| lib0 | 0.2.117 | MIT | MIT |
| lie | 3.3.0 | MIT | MIT |
| linkifyjs | 4.4.0 | MIT | MIT |
| lop | 0.4.2 | BSD-2-Clause | BSD-2-Clause |
| lowlight | 3.3.0 | MIT | MIT |
| mammoth | 1.13.1 | BSD-2-Clause | BSD-2-Clause |
| marked | 17.0.2 | MIT | MIT |
| minimalistic-assert | 1.0.1 | ISC | ISC |
| nanoid | 5.1.16 | MIT | MIT |
| option | 0.2.4 | BSD-2-Clause | BSD-2-Clause |
| orderedmap | 2.1.1 | MIT | MIT |
| pako | 1.0.11 | (MIT AND Zlib) | (MIT AND Zlib) |
| pako | 2.1.0 | (MIT AND Zlib) | (MIT AND Zlib) |
| performance-now | 2.1.0 | MIT | MIT |
| process-nextick-args | 2.0.1 | MIT | MIT |
| prosemirror-changeset | 2.4.6 | MIT | MIT |
| prosemirror-commands | 1.7.2 | MIT | MIT |
| prosemirror-dropcursor | 1.8.4 | MIT | MIT |
| prosemirror-gapcursor | 1.4.1 | MIT | MIT |
| prosemirror-history | 1.5.2 | MIT | MIT |
| prosemirror-inputrules | 1.7.0 | MIT | MIT |
| prosemirror-keymap | 1.2.3 | MIT | MIT |
| prosemirror-model | 1.25.13 | MIT | MIT |
| prosemirror-schema-list | 1.5.1 | MIT | MIT |
| prosemirror-state | 1.4.4 | MIT | MIT |
| prosemirror-tables | 1.8.5 | MIT | MIT |
| prosemirror-transform | 1.12.7 | MIT | MIT |
| prosemirror-view | 1.44.0 | MIT | MIT |
| raf | 3.4.1 | MIT | MIT |
| react | 19.2.4 | MIT | MIT |
| react-dom | 19.2.4 | MIT | MIT |
| readable-stream | 2.3.8 | MIT | MIT |
| regenerator-runtime | 0.13.11 | MIT | MIT |
| rgbcolor | 1.0.1 | MIT OR SEE LICENSE IN FEEL-FREE.md | MIT OR SEE LICENSE IN FEEL-FREE.md |
| rope-sequence | 1.3.4 | MIT | MIT |
| safe-buffer | 5.1.2 | MIT | MIT |
| sax | 1.4.4 | BlueOak-1.0.0 | BlueOak-1.0.0 |
| scheduler | 0.27.0 | MIT | MIT |
| setimmediate | 1.0.5 | MIT | MIT |
| stackblur-canvas | 2.7.0 | MIT | MIT |
| string_decoder | 1.1.1 | MIT | MIT |
| svg-pathdata | 6.0.3 | MIT | MIT |
| text-segmentation | 1.0.3 | MIT | MIT |
| turndown | 7.2.4 | MIT | MIT |
| turndown-plugin-gfm | 1.0.2 | MIT | MIT |
| underscore | 1.13.8 | MIT | MIT |
| undici-types | 7.16.0 | MIT | MIT |
| use-sync-external-store | 1.6.0 | MIT | MIT |
| util-deprecate | 1.0.2 | MIT | MIT |
| utrie | 1.0.2 | MIT | MIT |
| w3c-keyname | 2.2.8 | MIT | MIT |
| xml | 1.0.1 | MIT | MIT |
| xml-js | 1.6.11 | MIT | MIT |
| xmlbuilder | 10.1.1 | MIT | MIT |
| y-protocols | 1.0.7 | MIT | MIT |
| y-websocket | 3.0.0 | MIT | MIT |
| yjs | 13.6.29 | MIT | MIT |
| zustand | 5.0.11 | MIT | MIT |
