# THIRD-PARTY-NOTICES.md — FluxSlate

Generated 2026-08-21 from locked production dependencies (frontend `app/package-lock.json`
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

- **Rust**: 507 production+normal dependencies linked into the compiled binary (dev-dependencies and
  build-only dependencies excluded — they never ship). `fluxslate` itself (the workspace crate) is
  excluded from the table below; it is SummitFlux's own code.
- **npm**: 488 production dependencies (`npm ls --omit=dev` resolution) — code that ships in the Vite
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

## Rust production dependencies (507)

Source: `app/src-tauri/Cargo.lock` resolved via `cargo metadata` (crates.io registry metadata per crate).

| Package | Version | Declared license | Chosen/notes |
|---|---|---|---|
| encoding_rs | 0.8.35 | (Apache-2.0 OR MIT) AND BSD-3-Clause | (Apache-2.0 OR MIT) AND BSD-3-Clause |
| unicode-ident | 1.0.23 | (Apache-2.0 OR MIT) AND Unicode-3.0 | (Apache-2.0 OR MIT) AND Unicode-3.0 |
| adler2 | 2.0.1 | 0BSD OR Apache-2.0 OR MIT | 0BSD OR Apache-2.0 OR MIT |
| gethostname | 1.1.0 | Apache-2.0 | Apache-2.0 |
| openssl | 0.10.75 | Apache-2.0 | Apache-2.0 |
| sync_wrapper | 1.0.2 | Apache-2.0 | Apache-2.0 |
| tao | 0.34.5 | Apache-2.0 | Apache-2.0 |
| ring | 0.17.14 | Apache-2.0 AND ISC | Apache-2.0 AND ISC |
| dpi | 0.1.2 | Apache-2.0 AND MIT | Apache-2.0 AND MIT |
| linux-raw-sys | 0.11.0 | Apache-2.0 OR Apache-2.0 WITH LLVM-exception OR MIT | Apache-2.0 OR Apache-2.0 WITH LLVM-exception OR MIT |
| rustix | 1.1.3 | Apache-2.0 OR Apache-2.0 WITH LLVM-exception OR MIT | Apache-2.0 OR Apache-2.0 WITH LLVM-exception OR MIT |
| wasi | 0.11.1+wasi-snapshot-preview1 | Apache-2.0 OR Apache-2.0 WITH LLVM-exception OR MIT | Apache-2.0 OR Apache-2.0 WITH LLVM-exception OR MIT |
| wasip2 | 1.0.2+wasi-0.2.9 | Apache-2.0 OR Apache-2.0 WITH LLVM-exception OR MIT | Apache-2.0 OR Apache-2.0 WITH LLVM-exception OR MIT |
| wit-bindgen | 0.51.0 | Apache-2.0 OR Apache-2.0 WITH LLVM-exception OR MIT | Apache-2.0 OR Apache-2.0 WITH LLVM-exception OR MIT |
| fiat-crypto | 0.2.9 | Apache-2.0 OR BSD-1-Clause OR MIT | Apache-2.0 OR BSD-1-Clause OR MIT |
| zerocopy | 0.8.39 | Apache-2.0 OR BSD-2-Clause OR MIT | Apache-2.0 OR BSD-2-Clause OR MIT |
| zerocopy-derive | 0.8.39 | Apache-2.0 OR BSD-2-Clause OR MIT | Apache-2.0 OR BSD-2-Clause OR MIT |
| moxcms | 0.7.11 | Apache-2.0 OR BSD-3-Clause | Apache-2.0 OR BSD-3-Clause |
| pxfm | 0.1.27 | Apache-2.0 OR BSD-3-Clause | Apache-2.0 OR BSD-3-Clause |
| num_enum | 0.7.5 | Apache-2.0 OR BSD-3-Clause OR MIT | Apache-2.0 OR BSD-3-Clause OR MIT |
| num_enum_derive | 0.7.5 | Apache-2.0 OR BSD-3-Clause OR MIT | Apache-2.0 OR BSD-3-Clause OR MIT |
| ryu | 1.0.23 | Apache-2.0 OR BSL-1.0 | Apache-2.0 OR BSL-1.0 |
| dunce | 1.0.5 | Apache-2.0 OR CC0-1.0 OR MIT-0 | Apache-2.0 OR CC0-1.0 OR MIT-0 |
| hyper-rustls | 0.27.7 | Apache-2.0 OR ISC OR MIT | Apache-2.0 OR ISC OR MIT |
| rustls | 0.23.36 | Apache-2.0 OR ISC OR MIT | Apache-2.0 OR ISC OR MIT |
| rustls-native-certs | 0.8.4 | Apache-2.0 OR ISC OR MIT | Apache-2.0 OR ISC OR MIT |
| r-efi | 5.3.0 | Apache-2.0 OR LGPL-2.1-or-later OR MIT | Apache-2.0 OR LGPL-2.1-or-later OR MIT |
| android_system_properties | 0.1.5 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| anyhow | 1.0.103 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| arbitrary | 1.4.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| atomic-waker | 1.1.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| base64 | 0.21.7 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| base64 | 0.22.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| base64ct | 1.8.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| bitflags | 1.3.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| bitflags | 2.10.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| block-buffer | 0.10.4 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| bumpalo | 3.19.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| camino | 1.2.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| cargo-platform | 0.1.9 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| cesu8 | 1.1.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| cfg-if | 1.0.4 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| chrono | 0.4.43 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| const-oid | 0.9.6 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| cookie | 0.18.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| core-foundation | 0.9.4 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| core-foundation | 0.10.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| core-foundation-sys | 0.8.7 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| core-graphics | 0.24.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| core-graphics-types | 0.2.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| cpufeatures | 0.2.17 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| crc32fast | 1.5.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| crossbeam-channel | 0.5.15 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| crossbeam-utils | 0.8.21 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| crypto-common | 0.1.7 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| ctor | 0.2.9 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| curve25519-dalek-derive | 0.1.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| der | 0.7.10 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| deranged | 0.5.6 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| derive_arbitrary | 1.4.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| digest | 0.10.7 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| dirs | 6.0.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| dirs-sys | 0.5.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| displaydoc | 0.2.5 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| dtoa | 1.0.11 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| dyn-clone | 1.0.20 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| ed25519 | 2.2.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| embed_plist | 1.2.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| equivalent | 1.0.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| erased-serde | 0.4.9 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| errno | 0.3.14 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| fastrand | 2.3.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| fdeflate | 0.3.7 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| field-offset | 0.3.6 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| filetime | 0.2.29 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| flate2 | 1.1.9 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| fnv | 1.0.7 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| foreign-types | 0.3.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| foreign-types | 0.5.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| foreign-types-macros | 0.2.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| foreign-types-shared | 0.1.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| foreign-types-shared | 0.3.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| form_urlencoded | 1.2.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| futf | 0.1.5 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| futures-channel | 0.3.31 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| futures-core | 0.3.31 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| futures-executor | 0.3.31 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| futures-io | 0.3.31 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| futures-macro | 0.3.31 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| futures-sink | 0.3.31 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| futures-task | 0.3.31 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| futures-util | 0.3.31 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| fxhash | 0.2.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| getrandom | 0.2.17 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| getrandom | 0.3.4 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| glob | 0.3.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| global-hotkey | 0.7.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| hashbrown | 0.12.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| hashbrown | 0.16.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| heck | 0.4.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| heck | 0.5.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| hex | 0.4.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| html5ever | 0.29.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| http | 1.4.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| httparse | 1.10.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| httpdate | 1.0.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| hyper-tls | 0.6.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| iana-time-zone | 0.1.65 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| iana-time-zone-haiku | 0.1.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| ident_case | 1.0.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| idna | 1.1.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| idna_adapter | 1.2.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| image | 0.25.9 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| indexmap | 1.9.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| indexmap | 2.13.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| ipnet | 2.11.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| iri-string | 0.7.10 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| itoa | 1.0.17 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| jni | 0.21.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| jni-sys | 0.3.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| js-sys | 0.3.85 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| json-patch | 3.0.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| jsonptr | 0.6.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| keyboard-types | 0.7.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| keyring | 3.6.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| lazy_static | 1.5.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| libappindicator | 0.9.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| libappindicator-sys | 0.9.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| libc | 0.2.181 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| lock_api | 0.4.14 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| log | 0.4.29 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| mac | 0.1.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| markup5ever | 0.14.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| match_token | 0.1.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| mime | 0.3.17 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| muda | 0.17.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| native-tls | 0.2.18 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| ndk | 0.9.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| ndk-context | 0.1.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| ndk-sys | 0.6.0+11769913 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| nodrop | 0.1.14 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| num-conv | 0.2.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| num-traits | 0.2.19 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| once_cell | 1.21.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| openssl-macros | 0.1.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| openssl-probe | 0.2.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| osakit | 0.3.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| parking_lot | 0.12.5 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| parking_lot_core | 0.9.12 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| pem-rfc7468 | 0.7.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| percent-encoding | 2.3.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| pin-project-lite | 0.2.16 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| pin-utils | 0.1.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| pkcs8 | 0.10.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| png | 0.17.16 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| png | 0.18.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| powerfmt | 0.2.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| ppv-lite86 | 0.2.21 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| proc-macro-crate | 1.3.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| proc-macro-crate | 2.0.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| proc-macro-crate | 3.4.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| proc-macro-error | 1.0.4 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| proc-macro-error-attr | 1.0.4 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| proc-macro-hack | 0.5.20+deprecated | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| proc-macro2 | 1.0.106 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| quote | 1.0.44 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| rand | 0.8.6 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| rand | 0.9.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| rand_chacha | 0.3.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| rand_chacha | 0.9.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| rand_core | 0.6.4 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| rand_core | 0.9.5 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| ref-cast | 1.0.25 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| ref-cast-impl | 1.0.25 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| regex | 1.12.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| regex-automata | 0.4.14 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| regex-syntax | 0.8.9 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| reqwest | 0.12.28 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| reqwest | 0.13.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| rustls-pki-types | 1.14.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| rustls-platform-verifier | 0.6.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| rustls-platform-verifier-android | 0.1.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| rustversion | 1.0.22 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| scopeguard | 1.2.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| security-framework | 2.11.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| security-framework | 3.6.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| security-framework-sys | 2.17.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| semver | 1.0.27 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| serde | 1.0.228 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| serde-untagged | 0.1.9 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| serde_core | 1.0.228 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| serde_derive | 1.0.228 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| serde_derive_internals | 0.29.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| serde_json | 1.0.157 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| serde_path_to_error | 0.1.20 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| serde_repr | 0.1.20 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| serde_spanned | 0.6.9 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| serde_spanned | 1.0.4 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| serde_urlencoded | 0.7.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| serde_with | 3.16.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| serde_with_macros | 3.16.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| serialize-to-javascript | 0.1.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| serialize-to-javascript-impl | 0.1.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| servo_arc | 0.2.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| sha1 | 0.10.6 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| sha2 | 0.10.9 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| signal-hook-registry | 1.4.8 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| signature | 2.2.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| siphasher | 0.3.11 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| siphasher | 1.0.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| smallvec | 1.15.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| socket2 | 0.6.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| softbuffer | 0.4.8 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| spki | 0.7.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| stable_deref_trait | 1.2.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| string_cache | 0.8.9 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| swift-rs | 1.0.7 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| syn | 1.0.109 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| syn | 2.0.114 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| system-configuration | 0.7.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| system-configuration-sys | 0.6.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tao-macros | 0.1.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tar | 0.4.46 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri | 2.10.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-codegen | 2.5.4 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-macros | 2.5.4 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-plugin-dialog | 2.6.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-plugin-fs | 2.4.5 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-plugin-global-shortcut | 2.3.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-plugin-store | 2.4.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-plugin-updater | 2.10.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-runtime | 2.10.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-runtime-wry | 2.10.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tauri-utils | 2.8.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tempfile | 3.25.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tendril | 0.4.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| thiserror | 1.0.69 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| thiserror | 2.0.18 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| thiserror-impl | 1.0.69 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| thiserror-impl | 2.0.18 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| time | 0.3.47 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| time-core | 0.1.8 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| time-macros | 0.2.27 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tokio-rustls | 0.26.4 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| toml | 0.9.12+spec-1.1.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| toml_datetime | 0.6.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| toml_datetime | 0.7.5+spec-1.1.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| toml_edit | 0.19.15 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| toml_edit | 0.20.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| toml_edit | 0.23.10+spec-1.0.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| toml_parser | 1.0.7+spec-1.1.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| toml_writer | 1.0.6+spec-1.1.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tray-icon | 0.21.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| tungstenite | 0.28.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| typeid | 1.0.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| typenum | 1.19.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| unic-char-property | 0.9.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| unic-char-range | 0.9.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| unic-common | 0.9.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| unic-ucd-ident | 0.9.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| unic-ucd-version | 0.9.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| unicode-segmentation | 1.12.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| url | 2.5.8 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| utf-8 | 0.7.6 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| utf8_iter | 1.0.4 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| uuid | 1.20.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| wasm-bindgen | 0.2.108 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| wasm-bindgen-futures | 0.4.58 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| wasm-bindgen-macro | 0.2.108 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| wasm-bindgen-macro-support | 0.2.108 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| wasm-bindgen-shared | 0.2.108 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| wasm-streams | 0.4.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| wasm-streams | 0.5.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| web-sys | 0.3.85 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| winapi | 0.3.9 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| winapi-i686-pc-windows-gnu | 0.4.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| winapi-x86_64-pc-windows-gnu | 0.4.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| window-vibrancy | 0.6.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows | 0.61.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-collections | 0.2.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-core | 0.61.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-core | 0.62.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-future | 0.2.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-implement | 0.60.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-interface | 0.59.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-link | 0.1.3 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-link | 0.2.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-numerics | 0.2.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-registry | 0.6.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-result | 0.3.4 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-result | 0.4.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-strings | 0.4.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-strings | 0.5.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-sys | 0.45.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-sys | 0.52.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-sys | 0.59.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-sys | 0.60.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-sys | 0.61.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-targets | 0.42.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-targets | 0.52.6 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-targets | 0.53.5 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-threading | 0.1.0 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows-version | 0.1.7 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_aarch64_gnullvm | 0.42.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_aarch64_gnullvm | 0.52.6 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_aarch64_gnullvm | 0.53.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_aarch64_msvc | 0.42.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_aarch64_msvc | 0.52.6 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_aarch64_msvc | 0.53.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_i686_gnu | 0.42.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_i686_gnu | 0.52.6 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_i686_gnu | 0.53.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_i686_gnullvm | 0.52.6 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_i686_gnullvm | 0.53.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_i686_msvc | 0.42.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_i686_msvc | 0.52.6 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_i686_msvc | 0.53.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_x86_64_gnu | 0.42.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_x86_64_gnu | 0.52.6 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_x86_64_gnu | 0.53.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_x86_64_gnullvm | 0.42.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_x86_64_gnullvm | 0.52.6 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_x86_64_gnullvm | 0.53.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_x86_64_msvc | 0.42.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_x86_64_msvc | 0.52.6 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| windows_x86_64_msvc | 0.53.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| wry | 0.54.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| x11rb | 0.13.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| x11rb-protocol | 0.13.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| xattr | 1.6.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| zeroize | 1.8.2 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| bytemuck | 1.25.0 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| dispatch2 | 0.3.0 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| miniz_oxide | 0.8.9 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| objc2-app-kit | 0.3.2 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| objc2-cloud-kit | 0.3.2 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| objc2-core-data | 0.3.2 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| objc2-core-foundation | 0.3.2 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| objc2-core-graphics | 0.3.2 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| objc2-core-image | 0.3.2 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| objc2-core-text | 0.3.2 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| objc2-core-video | 0.3.2 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| objc2-exception-helper | 0.1.1 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| objc2-io-surface | 0.3.2 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| objc2-javascript-core | 0.3.2 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| objc2-osa-kit | 0.3.2 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| objc2-quartz-core | 0.3.2 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| objc2-security | 0.3.2 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| objc2-ui-kit | 0.3.2 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| objc2-web-kit | 0.3.2 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| raw-window-handle | 0.6.2 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| xkeysym | 0.2.1 | Apache-2.0 OR MIT OR Zlib | Apache-2.0 OR MIT OR Zlib |
| alloc-no-stdlib | 2.0.4 | BSD-3-Clause | BSD-3-Clause |
| alloc-stdlib | 0.2.2 | BSD-3-Clause | BSD-3-Clause |
| curve25519-dalek | 4.1.3 | BSD-3-Clause | BSD-3-Clause |
| ed25519-dalek | 2.2.0 | BSD-3-Clause | BSD-3-Clause |
| subtle | 2.6.1 | BSD-3-Clause | BSD-3-Clause |
| brotli | 8.0.2 | BSD-3-Clause AND MIT | BSD-3-Clause AND MIT |
| matchit | 0.8.4 | BSD-3-Clause AND MIT | BSD-3-Clause AND MIT |
| brotli-decompressor | 5.0.0 | BSD-3-Clause OR MIT | BSD-3-Clause OR MIT |
| webpki-root-certs | 1.0.8 | CDLA-Permissive-2.0 | CDLA-Permissive-2.0 |
| libloading | 0.7.4 | ISC | ISC |
| rustls-webpki | 0.103.14 | ISC | ISC |
| untrusted | 0.9.0 | ISC | ISC |
| atk | 0.18.2 | MIT | MIT |
| atk-sys | 0.18.2 | MIT | MIT |
| axum | 0.8.8 | MIT | MIT |
| axum-core | 0.5.6 | MIT | MIT |
| block2 | 0.6.2 | MIT | MIT |
| bytes | 1.11.1 | MIT | MIT |
| cairo-rs | 0.18.5 | MIT | MIT |
| cairo-sys-rs | 0.18.2 | MIT | MIT |
| cargo_metadata | 0.19.2 | MIT | MIT |
| cfb | 0.7.3 | MIT | MIT |
| combine | 4.6.7 | MIT | MIT |
| convert_case | 0.4.0 | MIT | MIT |
| darling | 0.21.3 | MIT | MIT |
| darling_core | 0.21.3 | MIT | MIT |
| darling_macro | 0.21.3 | MIT | MIT |
| data-encoding | 2.10.0 | MIT | MIT |
| derive_more | 0.99.20 | MIT | MIT |
| dispatch | 0.2.0 | MIT | MIT |
| dlopen2 | 0.8.2 | MIT | MIT |
| dlopen2_derive | 0.4.3 | MIT | MIT |
| gdk | 0.18.2 | MIT | MIT |
| gdk-pixbuf | 0.18.5 | MIT | MIT |
| gdk-pixbuf-sys | 0.18.0 | MIT | MIT |
| gdk-sys | 0.18.2 | MIT | MIT |
| gdkwayland-sys | 0.18.2 | MIT | MIT |
| gdkx11 | 0.18.2 | MIT | MIT |
| gdkx11-sys | 0.18.2 | MIT | MIT |
| generic-array | 0.14.7 | MIT | MIT |
| gio | 0.18.4 | MIT | MIT |
| gio-sys | 0.18.1 | MIT | MIT |
| glib | 0.18.5 | MIT | MIT |
| glib-macros | 0.18.5 | MIT | MIT |
| glib-sys | 0.18.1 | MIT | MIT |
| gobject-sys | 0.18.0 | MIT | MIT |
| gtk | 0.18.2 | MIT | MIT |
| gtk-sys | 0.18.2 | MIT | MIT |
| gtk3-macros | 0.18.2 | MIT | MIT |
| h2 | 0.4.18 | MIT | MIT |
| hostname | 0.4.2 | MIT | MIT |
| http-body | 1.0.1 | MIT | MIT |
| http-body-util | 0.1.3 | MIT | MIT |
| hyper | 1.8.1 | MIT | MIT |
| hyper-util | 0.1.20 | MIT | MIT |
| ico | 0.5.0 | MIT | MIT |
| infer | 0.19.0 | MIT | MIT |
| javascriptcore-rs | 1.1.2 | MIT | MIT |
| javascriptcore-rs-sys | 1.1.1 | MIT | MIT |
| kuchikiki | 0.8.8-speedreader | MIT | MIT |
| libredox | 0.1.12 | MIT | MIT |
| matches | 0.1.10 | MIT | MIT |
| memoffset | 0.9.1 | MIT | MIT |
| minisign-verify | 0.2.5 | MIT | MIT |
| mio | 1.1.1 | MIT | MIT |
| new_debug_unreachable | 1.0.6 | MIT | MIT |
| objc2 | 0.6.3 | MIT | MIT |
| objc2-encode | 4.1.0 | MIT | MIT |
| objc2-foundation | 0.3.2 | MIT | MIT |
| openssl-sys | 0.9.111 | MIT | MIT |
| pango | 0.18.3 | MIT | MIT |
| pango-sys | 0.18.0 | MIT | MIT |
| phf | 0.8.0 | MIT | MIT |
| phf | 0.10.1 | MIT | MIT |
| phf | 0.11.3 | MIT | MIT |
| phf_generator | 0.10.0 | MIT | MIT |
| phf_generator | 0.11.3 | MIT | MIT |
| phf_macros | 0.10.0 | MIT | MIT |
| phf_macros | 0.11.3 | MIT | MIT |
| phf_shared | 0.8.0 | MIT | MIT |
| phf_shared | 0.10.0 | MIT | MIT |
| phf_shared | 0.11.3 | MIT | MIT |
| plist | 1.10.0 | MIT | MIT |
| precomputed-hash | 0.1.1 | MIT | MIT |
| quick-xml | 0.41.0 | MIT | MIT |
| redox_syscall | 0.5.18 | MIT | MIT |
| redox_users | 0.5.2 | MIT | MIT |
| rfd | 0.16.0 | MIT | MIT |
| schannel | 0.1.28 | MIT | MIT |
| schemars | 0.8.22 | MIT | MIT |
| schemars | 0.9.0 | MIT | MIT |
| schemars | 1.2.1 | MIT | MIT |
| schemars_derive | 0.8.22 | MIT | MIT |
| simd-adler32 | 0.3.8 | MIT | MIT |
| slab | 0.4.12 | MIT | MIT |
| soup3 | 0.5.0 | MIT | MIT |
| soup3-sys | 0.5.0 | MIT | MIT |
| strsim | 0.11.1 | MIT | MIT |
| synstructure | 0.13.2 | MIT | MIT |
| tokio | 1.49.0 | MIT | MIT |
| tokio-macros | 2.6.0 | MIT | MIT |
| tokio-native-tls | 0.3.1 | MIT | MIT |
| tokio-tungstenite | 0.28.0 | MIT | MIT |
| tokio-util | 0.7.18 | MIT | MIT |
| tower | 0.5.3 | MIT | MIT |
| tower-http | 0.6.8 | MIT | MIT |
| tower-layer | 0.3.3 | MIT | MIT |
| tower-service | 0.3.3 | MIT | MIT |
| tracing | 0.1.44 | MIT | MIT |
| tracing-attributes | 0.1.31 | MIT | MIT |
| tracing-core | 0.1.36 | MIT | MIT |
| try-lock | 0.2.5 | MIT | MIT |
| urlpattern | 0.3.0 | MIT | MIT |
| want | 0.3.1 | MIT | MIT |
| webkit2gtk | 2.0.2 | MIT | MIT |
| webkit2gtk-sys | 2.0.2 | MIT | MIT |
| webview2-com | 0.38.2 | MIT | MIT |
| webview2-com-macros | 0.8.1 | MIT | MIT |
| webview2-com-sys | 0.38.2 | MIT | MIT |
| winnow | 0.5.40 | MIT | MIT |
| winnow | 0.7.14 | MIT | MIT |
| x11 | 2.21.0 | MIT | MIT |
| x11-dl | 2.21.0 | MIT | MIT |
| zip | 4.6.1 | MIT | MIT |
| zmij | 1.0.20 | MIT | MIT |
| aho-corasick | 1.1.4 | MIT OR Unlicense | MIT OR Unlicense |
| byteorder | 1.5.0 | MIT OR Unlicense | MIT OR Unlicense |
| byteorder-lite | 0.1.0 | MIT OR Unlicense | MIT OR Unlicense |
| memchr | 2.8.0 | MIT OR Unlicense | MIT OR Unlicense |
| same-file | 1.0.6 | MIT OR Unlicense | MIT OR Unlicense |
| walkdir | 2.5.0 | MIT OR Unlicense | MIT OR Unlicense |
| winapi-util | 0.1.11 | MIT OR Unlicense | MIT OR Unlicense |
| cssparser | 0.29.6 | MPL-2.0 | MPL-2.0 |
| cssparser-macros | 0.6.1 | MPL-2.0 | MPL-2.0 |
| dtoa-short | 0.3.5 | MPL-2.0 | MPL-2.0 |
| option-ext | 0.2.0 | MPL-2.0 | MPL-2.0 |
| selectors | 0.24.0 | MPL-2.0 | MPL-2.0 |
| icu_collections | 2.1.1 | Unicode-3.0 | Unicode-3.0 |
| icu_locale_core | 2.1.1 | Unicode-3.0 | Unicode-3.0 |
| icu_normalizer | 2.1.1 | Unicode-3.0 | Unicode-3.0 |
| icu_normalizer_data | 2.1.1 | Unicode-3.0 | Unicode-3.0 |
| icu_properties | 2.1.2 | Unicode-3.0 | Unicode-3.0 |
| icu_properties_data | 2.1.2 | Unicode-3.0 | Unicode-3.0 |
| icu_provider | 2.1.1 | Unicode-3.0 | Unicode-3.0 |
| litemap | 0.8.1 | Unicode-3.0 | Unicode-3.0 |
| potential_utf | 0.1.4 | Unicode-3.0 | Unicode-3.0 |
| tinystr | 0.8.2 | Unicode-3.0 | Unicode-3.0 |
| writeable | 0.6.2 | Unicode-3.0 | Unicode-3.0 |
| yoke | 0.8.1 | Unicode-3.0 | Unicode-3.0 |
| yoke-derive | 0.8.1 | Unicode-3.0 | Unicode-3.0 |
| zerofrom | 0.1.6 | Unicode-3.0 | Unicode-3.0 |
| zerofrom-derive | 0.1.6 | Unicode-3.0 | Unicode-3.0 |
| zerotrie | 0.2.3 | Unicode-3.0 | Unicode-3.0 |
| zerovec | 0.11.5 | Unicode-3.0 | Unicode-3.0 |
| zerovec-derive | 0.11.2 | Unicode-3.0 | Unicode-3.0 |

## npm production dependencies (488)

Source: `app/package-lock.json` resolved via `npm ls --omit=dev` (each package's own `package.json`
`license` field, or `license-checker`'s SPDX-guess from a bundled `LICENSE` file where the field is a
starred entry like `MIT*`).

| Package | Version | Declared license | Chosen/notes |
|---|---|---|---|
| pako | 1.0.11 | (MIT AND Zlib) | (MIT AND Zlib) |
| pako | 2.1.0 | (MIT AND Zlib) | (MIT AND Zlib) |
| tslib | 2.8.1 | 0BSD | 0BSD |
| @chevrotain/types | 11.1.2 | Apache-2.0 | Apache-2.0 |
| @swc/helpers | 0.5.19 | Apache-2.0 | Apache-2.0 |
| dompurify | 3.4.13 | (MPL-2.0 OR Apache-2.0) | Apache-2.0 (declared: (MPL-2.0 OR Apache-2.0); chosen for distribution) |
| @tauri-apps/api | 2.10.1 | Apache-2.0 OR MIT | Apache-2.0 OR MIT |
| duck | 0.1.12 | BSD* | BSD* |
| @mixmark-io/domino | 2.2.0 | BSD-2-Clause | BSD-2-Clause |
| dingbat-to-unicode | 1.0.1 | BSD-2-Clause | BSD-2-Clause |
| entities | 6.0.1 | BSD-2-Clause | BSD-2-Clause |
| lop | 0.4.2 | BSD-2-Clause | BSD-2-Clause |
| mammoth | 1.13.1 | BSD-2-Clause | BSD-2-Clause |
| option | 0.2.4 | BSD-2-Clause | BSD-2-Clause |
| d3-array | 2.12.1 | BSD-3-Clause | BSD-3-Clause |
| d3-ease | 3.0.1 | BSD-3-Clause | BSD-3-Clause |
| d3-path | 1.0.9 | BSD-3-Clause | BSD-3-Clause |
| d3-sankey | 0.12.3 | BSD-3-Clause | BSD-3-Clause |
| d3-shape | 1.3.7 | BSD-3-Clause | BSD-3-Clause |
| highlight.js | 11.11.1 | BSD-3-Clause | BSD-3-Clause |
| rw | 1.3.3 | BSD-3-Clause | BSD-3-Clause |
| sax | 1.4.4 | BlueOak-1.0.0 | BlueOak-1.0.0 |
| @ungap/structured-clone | 1.3.0 | ISC | ISC |
| d3 | 7.9.0 | ISC | ISC |
| d3-array | 3.2.4 | ISC | ISC |
| d3-axis | 3.0.0 | ISC | ISC |
| d3-brush | 3.0.0 | ISC | ISC |
| d3-chord | 3.0.1 | ISC | ISC |
| d3-color | 3.1.0 | ISC | ISC |
| d3-contour | 4.0.2 | ISC | ISC |
| d3-delaunay | 6.0.4 | ISC | ISC |
| d3-dispatch | 3.0.1 | ISC | ISC |
| d3-drag | 3.0.0 | ISC | ISC |
| d3-dsv | 3.0.1 | ISC | ISC |
| d3-fetch | 3.0.1 | ISC | ISC |
| d3-force | 3.0.0 | ISC | ISC |
| d3-format | 3.1.2 | ISC | ISC |
| d3-geo | 3.1.1 | ISC | ISC |
| d3-hierarchy | 3.1.2 | ISC | ISC |
| d3-interpolate | 3.0.1 | ISC | ISC |
| d3-path | 3.1.0 | ISC | ISC |
| d3-polygon | 3.0.1 | ISC | ISC |
| d3-quadtree | 3.0.1 | ISC | ISC |
| d3-random | 3.0.1 | ISC | ISC |
| d3-scale | 4.0.2 | ISC | ISC |
| d3-scale-chromatic | 3.1.0 | ISC | ISC |
| d3-selection | 3.0.0 | ISC | ISC |
| d3-shape | 3.2.0 | ISC | ISC |
| d3-time | 3.1.0 | ISC | ISC |
| d3-time-format | 4.1.0 | ISC | ISC |
| d3-timer | 3.0.1 | ISC | ISC |
| d3-transition | 3.0.1 | ISC | ISC |
| d3-zoom | 3.0.0 | ISC | ISC |
| delaunator | 5.1.0 | ISC | ISC |
| hast-util-from-dom | 5.0.1 | ISC | ISC |
| hsl-to-rgb-for-reals | 1.1.1 | ISC | ISC |
| hyphen | 1.14.1 | ISC | ISC |
| inherits | 2.0.4 | ISC | ISC |
| internmap | 1.0.1 | ISC | ISC |
| internmap | 2.0.3 | ISC | ISC |
| minimalistic-assert | 1.0.1 | ISC | ISC |
| svg-arc-to-cubic-bezier | 3.2.0 | ISC | ISC |
| @antfu/install-pkg | 1.1.0 | MIT | MIT |
| @babel/runtime | 7.28.6 | MIT | MIT |
| @braintree/sanitize-url | 7.1.2 | MIT | MIT |
| @codemirror/autocomplete | 6.20.0 | MIT | MIT |
| @codemirror/commands | 6.10.2 | MIT | MIT |
| @codemirror/lang-cpp | 6.0.3 | MIT | MIT |
| @codemirror/lang-css | 6.3.1 | MIT | MIT |
| @codemirror/lang-go | 6.0.1 | MIT | MIT |
| @codemirror/lang-html | 6.4.11 | MIT | MIT |
| @codemirror/lang-java | 6.0.2 | MIT | MIT |
| @codemirror/lang-javascript | 6.2.4 | MIT | MIT |
| @codemirror/lang-json | 6.0.2 | MIT | MIT |
| @codemirror/lang-markdown | 6.5.0 | MIT | MIT |
| @codemirror/lang-php | 6.0.2 | MIT | MIT |
| @codemirror/lang-python | 6.2.1 | MIT | MIT |
| @codemirror/lang-rust | 6.0.2 | MIT | MIT |
| @codemirror/lang-sql | 6.10.0 | MIT | MIT |
| @codemirror/lang-xml | 6.1.0 | MIT | MIT |
| @codemirror/lang-yaml | 6.1.2 | MIT | MIT |
| @codemirror/language | 6.12.1 | MIT | MIT |
| @codemirror/lint | 6.9.4 | MIT | MIT |
| @codemirror/search | 6.6.0 | MIT | MIT |
| @codemirror/state | 6.5.4 | MIT | MIT |
| @codemirror/theme-one-dark | 6.1.3 | MIT | MIT |
| @codemirror/view | 6.39.13 | MIT | MIT |
| @floating-ui/core | 1.7.5 | MIT | MIT |
| @floating-ui/dom | 1.7.6 | MIT | MIT |
| @floating-ui/utils | 0.2.11 | MIT | MIT |
| @iconify/types | 2.0.0 | MIT | MIT |
| @iconify/utils | 3.1.0 | MIT | MIT |
| @lezer/common | 1.5.1 | MIT | MIT |
| @lezer/cpp | 1.1.5 | MIT | MIT |
| @lezer/css | 1.3.0 | MIT | MIT |
| @lezer/go | 1.0.1 | MIT | MIT |
| @lezer/highlight | 1.2.3 | MIT | MIT |
| @lezer/html | 1.3.13 | MIT | MIT |
| @lezer/java | 1.1.3 | MIT | MIT |
| @lezer/javascript | 1.5.4 | MIT | MIT |
| @lezer/json | 1.0.3 | MIT | MIT |
| @lezer/lr | 1.4.8 | MIT | MIT |
| @lezer/markdown | 1.6.3 | MIT | MIT |
| @lezer/php | 1.0.5 | MIT | MIT |
| @lezer/python | 1.1.18 | MIT | MIT |
| @lezer/rust | 1.0.2 | MIT | MIT |
| @lezer/xml | 1.0.6 | MIT | MIT |
| @lezer/yaml | 1.0.4 | MIT | MIT |
| @marijn/find-cluster-break | 1.0.2 | MIT | MIT |
| @mermaid-js/parser | 1.2.0 | MIT | MIT |
| @react-pdf/fns | 3.1.2 | MIT | MIT |
| @react-pdf/font | 4.0.4 | MIT | MIT |
| @react-pdf/image | 3.0.4 | MIT | MIT |
| @react-pdf/layout | 4.4.2 | MIT | MIT |
| @react-pdf/pdfkit | 4.1.0 | MIT | MIT |
| @react-pdf/png-js | 3.0.0 | MIT | MIT |
| @react-pdf/primitives | 4.1.1 | MIT | MIT |
| @react-pdf/reconciler | 2.0.0 | MIT | MIT |
| @react-pdf/render | 4.3.2 | MIT | MIT |
| @react-pdf/renderer | 4.3.2 | MIT | MIT |
| @react-pdf/stylesheet | 6.1.2 | MIT | MIT |
| @react-pdf/textkit | 6.1.0 | MIT | MIT |
| @react-pdf/types | 2.9.2 | MIT | MIT |
| @replit/codemirror-vim | 6.3.0 | MIT | MIT |
| @tiptap/core | 3.22.5 | MIT | MIT |
| @tiptap/extension-blockquote | 3.19.0 | MIT | MIT |
| @tiptap/extension-bold | 3.19.0 | MIT | MIT |
| @tiptap/extension-bubble-menu | 3.19.0 | MIT | MIT |
| @tiptap/extension-bullet-list | 3.19.0 | MIT | MIT |
| @tiptap/extension-code | 3.19.0 | MIT | MIT |
| @tiptap/extension-code-block | 3.22.5 | MIT | MIT |
| @tiptap/extension-code-block-lowlight | 3.22.5 | MIT | MIT |
| @tiptap/extension-collaboration | 3.22.3 | MIT | MIT |
| @tiptap/extension-collaboration-cursor | 3.0.0 | MIT | MIT |
| @tiptap/extension-color | 3.19.0 | MIT | MIT |
| @tiptap/extension-document | 3.19.0 | MIT | MIT |
| @tiptap/extension-dropcursor | 3.19.0 | MIT | MIT |
| @tiptap/extension-floating-menu | 3.19.0 | MIT | MIT |
| @tiptap/extension-font-family | 3.19.0 | MIT | MIT |
| @tiptap/extension-gapcursor | 3.19.0 | MIT | MIT |
| @tiptap/extension-hard-break | 3.19.0 | MIT | MIT |
| @tiptap/extension-heading | 3.19.0 | MIT | MIT |
| @tiptap/extension-highlight | 3.19.0 | MIT | MIT |
| @tiptap/extension-horizontal-rule | 3.19.0 | MIT | MIT |
| @tiptap/extension-image | 3.20.0 | MIT | MIT |
| @tiptap/extension-italic | 3.19.0 | MIT | MIT |
| @tiptap/extension-link | 3.22.5 | MIT | MIT |
| @tiptap/extension-list | 3.22.3 | MIT | MIT |
| @tiptap/extension-list-item | 3.19.0 | MIT | MIT |
| @tiptap/extension-list-keymap | 3.19.0 | MIT | MIT |
| @tiptap/extension-ordered-list | 3.19.0 | MIT | MIT |
| @tiptap/extension-paragraph | 3.19.0 | MIT | MIT |
| @tiptap/extension-placeholder | 3.19.0 | MIT | MIT |
| @tiptap/extension-strike | 3.19.0 | MIT | MIT |
| @tiptap/extension-table | 3.20.0 | MIT | MIT |
| @tiptap/extension-table-cell | 3.20.0 | MIT | MIT |
| @tiptap/extension-table-header | 3.20.0 | MIT | MIT |
| @tiptap/extension-table-row | 3.20.0 | MIT | MIT |
| @tiptap/extension-task-item | 3.22.3 | MIT | MIT |
| @tiptap/extension-task-list | 3.22.3 | MIT | MIT |
| @tiptap/extension-text | 3.19.0 | MIT | MIT |
| @tiptap/extension-text-align | 3.19.0 | MIT | MIT |
| @tiptap/extension-text-style | 3.19.0 | MIT | MIT |
| @tiptap/extension-typography | 3.19.0 | MIT | MIT |
| @tiptap/extension-underline | 3.19.0 | MIT | MIT |
| @tiptap/extensions | 3.19.0 | MIT | MIT |
| @tiptap/pm | 3.22.5 | MIT | MIT |
| @tiptap/react | 3.19.0 | MIT | MIT |
| @tiptap/starter-kit | 3.19.0 | MIT | MIT |
| @tiptap/y-tiptap | 3.0.3 | MIT | MIT |
| @types/d3 | 7.4.3 | MIT | MIT |
| @types/d3-array | 3.2.2 | MIT | MIT |
| @types/d3-axis | 3.0.6 | MIT | MIT |
| @types/d3-brush | 3.0.6 | MIT | MIT |
| @types/d3-chord | 3.0.6 | MIT | MIT |
| @types/d3-color | 3.1.3 | MIT | MIT |
| @types/d3-contour | 3.0.6 | MIT | MIT |
| @types/d3-delaunay | 6.0.4 | MIT | MIT |
| @types/d3-dispatch | 3.0.7 | MIT | MIT |
| @types/d3-drag | 3.0.7 | MIT | MIT |
| @types/d3-dsv | 3.0.7 | MIT | MIT |
| @types/d3-ease | 3.0.2 | MIT | MIT |
| @types/d3-fetch | 3.0.7 | MIT | MIT |
| @types/d3-force | 3.0.10 | MIT | MIT |
| @types/d3-format | 3.0.4 | MIT | MIT |
| @types/d3-geo | 3.1.0 | MIT | MIT |
| @types/d3-hierarchy | 3.1.7 | MIT | MIT |
| @types/d3-interpolate | 3.0.4 | MIT | MIT |
| @types/d3-path | 3.1.1 | MIT | MIT |
| @types/d3-polygon | 3.0.2 | MIT | MIT |
| @types/d3-quadtree | 3.0.6 | MIT | MIT |
| @types/d3-random | 3.0.3 | MIT | MIT |
| @types/d3-scale | 4.0.9 | MIT | MIT |
| @types/d3-scale-chromatic | 3.1.0 | MIT | MIT |
| @types/d3-selection | 3.0.11 | MIT | MIT |
| @types/d3-shape | 3.1.8 | MIT | MIT |
| @types/d3-time | 3.0.4 | MIT | MIT |
| @types/d3-time-format | 4.0.3 | MIT | MIT |
| @types/d3-timer | 3.0.2 | MIT | MIT |
| @types/d3-transition | 3.0.9 | MIT | MIT |
| @types/d3-zoom | 3.0.8 | MIT | MIT |
| @types/debug | 4.1.12 | MIT | MIT |
| @types/estree | 1.0.9 | MIT | MIT |
| @types/estree-jsx | 1.0.5 | MIT | MIT |
| @types/geojson | 7946.0.16 | MIT | MIT |
| @types/hast | 3.0.4 | MIT | MIT |
| @types/katex | 0.16.8 | MIT | MIT |
| @types/mdast | 4.0.4 | MIT | MIT |
| @types/ms | 2.1.0 | MIT | MIT |
| @types/node | 24.10.13 | MIT | MIT |
| @types/pako | 2.0.4 | MIT | MIT |
| @types/raf | 3.4.3 | MIT | MIT |
| @types/react | 19.2.14 | MIT | MIT |
| @types/react-dom | 19.2.3 | MIT | MIT |
| @types/trusted-types | 2.0.7 | MIT | MIT |
| @types/unist | 2.0.11 | MIT | MIT |
| @types/unist | 3.0.3 | MIT | MIT |
| @types/use-sync-external-store | 0.0.6 | MIT | MIT |
| @upsetjs/venn.js | 2.0.0 | MIT | MIT |
| @xmldom/xmldom | 0.8.13 | MIT | MIT |
| abs-svg-path | 0.1.1 | MIT | MIT |
| acorn | 8.16.0 | MIT | MIT |
| argparse | 3.0.5 | PSF-2.0 | PSF-2.0 |
| bail | 2.0.2 | MIT | MIT |
| base64-arraybuffer | 1.0.2 | MIT | MIT |
| base64-js | 0.0.8 | MIT | MIT |
| base64-js | 1.5.1 | MIT | MIT |
| bidi-js | 1.0.3 | MIT | MIT |
| brotli | 1.3.3 | MIT | MIT |
| browserify-zlib | 0.2.0 | MIT | MIT |
| canvg | 3.0.11 | MIT | MIT |
| ccount | 2.0.1 | MIT | MIT |
| character-entities | 2.0.2 | MIT | MIT |
| character-entities-html4 | 2.1.0 | MIT | MIT |
| character-entities-legacy | 3.0.0 | MIT | MIT |
| character-reference-invalid | 2.0.1 | MIT | MIT |
| clone | 2.1.2 | MIT | MIT |
| codemirror | 6.0.2 | MIT | MIT |
| color-name | 1.1.4 | MIT | MIT |
| color-string | 1.9.1 | MIT | MIT |
| comma-separated-tokens | 2.0.3 | MIT | MIT |
| commander | 7.2.0 | MIT | MIT |
| commander | 8.3.0 | MIT | MIT |
| confbox | 0.1.8 | MIT | MIT |
| core-js | 3.48.0 | MIT | MIT |
| core-util-is | 1.0.3 | MIT | MIT |
| cose-base | 1.0.3 | MIT | MIT |
| cose-base | 2.2.0 | MIT | MIT |
| crelt | 1.0.6 | MIT | MIT |
| crypto-js | 4.2.0 | MIT | MIT |
| css-line-break | 2.1.0 | MIT | MIT |
| csstype | 3.2.3 | MIT | MIT |
| cytoscape | 3.34.0 | MIT | MIT |
| cytoscape-cose-bilkent | 4.1.0 | MIT | MIT |
| cytoscape-fcose | 2.2.0 | MIT | MIT |
| dagre-d3-es | 7.0.14 | MIT | MIT |
| dayjs | 1.11.21 | MIT | MIT |
| debug | 4.4.3 | MIT | MIT |
| decode-named-character-reference | 1.3.0 | MIT | MIT |
| dequal | 2.0.3 | MIT | MIT |
| devlop | 1.1.0 | MIT | MIT |
| dfa | 1.2.0 | MIT | MIT |
| docx | 9.5.1 | MIT | MIT |
| emoji-regex-xs | 1.0.0 | MIT | MIT |
| es-toolkit | 1.50.0 | MIT | MIT |
| escape-string-regexp | 5.0.0 | MIT | MIT |
| estree-util-is-identifier-name | 3.0.0 | MIT | MIT |
| events | 3.3.0 | MIT | MIT |
| extend | 3.0.2 | MIT | MIT |
| fast-deep-equal | 3.1.3 | MIT | MIT |
| fast-equals | 5.4.0 | MIT | MIT |
| fast-png | 6.4.0 | MIT | MIT |
| fflate | 0.8.2 | MIT | MIT |
| fontkit | 2.0.4 | MIT | MIT |
| hachure-fill | 0.5.2 | MIT | MIT |
| hash.js | 1.1.7 | MIT | MIT |
| hast-util-from-html | 2.0.3 | MIT | MIT |
| hast-util-from-html-isomorphic | 2.0.0 | MIT | MIT |
| hast-util-from-parse5 | 8.0.3 | MIT | MIT |
| hast-util-is-element | 3.0.0 | MIT | MIT |
| hast-util-parse-selector | 4.0.0 | MIT | MIT |
| hast-util-raw | 9.1.0 | MIT | MIT |
| hast-util-to-jsx-runtime | 2.3.6 | MIT | MIT |
| hast-util-to-parse5 | 8.0.1 | MIT | MIT |
| hast-util-to-text | 4.0.2 | MIT | MIT |
| hast-util-whitespace | 3.0.0 | MIT | MIT |
| hastscript | 9.0.1 | MIT | MIT |
| hsl-to-hex | 1.0.0 | MIT | MIT |
| html-url-attributes | 3.0.1 | MIT | MIT |
| html-void-elements | 3.0.0 | MIT | MIT |
| html2canvas | 1.4.1 | MIT | MIT |
| iconv-lite | 0.6.3 | MIT | MIT |
| immediate | 3.0.6 | MIT | MIT |
| inline-style-parser | 0.2.7 | MIT | MIT |
| iobuffer | 5.4.0 | MIT | MIT |
| is-alphabetical | 2.0.1 | MIT | MIT |
| is-alphanumerical | 2.0.1 | MIT | MIT |
| is-arrayish | 0.3.4 | MIT | MIT |
| is-decimal | 2.0.1 | MIT | MIT |
| is-hexadecimal | 2.0.1 | MIT | MIT |
| is-plain-obj | 4.1.0 | MIT | MIT |
| is-url | 1.2.4 | MIT | MIT |
| isarray | 1.0.0 | MIT | MIT |
| isomorphic.js | 0.2.5 | MIT | MIT |
| jay-peg | 1.1.1 | MIT | MIT |
| js-tokens | 4.0.0 | MIT | MIT |
| jspdf | 4.2.1 | MIT | MIT |
| katex | 0.16.47 | MIT | MIT |
| layout-base | 1.0.2 | MIT | MIT |
| layout-base | 2.0.1 | MIT | MIT |
| lib0 | 0.2.117 | MIT | MIT |
| lie | 3.3.0 | MIT | MIT |
| linebreak | 1.1.0 | MIT | MIT |
| linkifyjs | 4.3.2 | MIT | MIT |
| lodash-es | 4.18.1 | MIT | MIT |
| longest-streak | 3.1.0 | MIT | MIT |
| loose-envify | 1.4.0 | MIT | MIT |
| lowlight | 3.3.0 | MIT | MIT |
| markdown-table | 3.0.4 | MIT | MIT |
| marked | 16.4.2 | MIT | MIT |
| marked | 17.0.2 | MIT | MIT |
| mdast-util-find-and-replace | 3.0.2 | MIT | MIT |
| mdast-util-from-markdown | 2.0.2 | MIT | MIT |
| mdast-util-gfm | 3.1.0 | MIT | MIT |
| mdast-util-gfm-autolink-literal | 2.0.1 | MIT | MIT |
| mdast-util-gfm-footnote | 2.1.0 | MIT | MIT |
| mdast-util-gfm-strikethrough | 2.0.0 | MIT | MIT |
| mdast-util-gfm-table | 2.0.0 | MIT | MIT |
| mdast-util-gfm-task-list-item | 2.0.0 | MIT | MIT |
| mdast-util-math | 3.0.0 | MIT | MIT |
| mdast-util-mdx-expression | 2.0.1 | MIT | MIT |
| mdast-util-mdx-jsx | 3.2.0 | MIT | MIT |
| mdast-util-mdxjs-esm | 2.0.1 | MIT | MIT |
| mdast-util-phrasing | 4.1.0 | MIT | MIT |
| mdast-util-to-hast | 13.2.1 | MIT | MIT |
| mdast-util-to-markdown | 2.1.2 | MIT | MIT |
| mdast-util-to-string | 4.0.0 | MIT | MIT |
| media-engine | 1.0.3 | MIT | MIT |
| mermaid | 11.16.1 | MIT | MIT |
| micromark | 4.0.2 | MIT | MIT |
| micromark-core-commonmark | 2.0.3 | MIT | MIT |
| micromark-extension-gfm | 3.0.0 | MIT | MIT |
| micromark-extension-gfm-autolink-literal | 2.1.0 | MIT | MIT |
| micromark-extension-gfm-footnote | 2.1.0 | MIT | MIT |
| micromark-extension-gfm-strikethrough | 2.1.0 | MIT | MIT |
| micromark-extension-gfm-table | 2.1.1 | MIT | MIT |
| micromark-extension-gfm-tagfilter | 2.0.0 | MIT | MIT |
| micromark-extension-gfm-task-list-item | 2.1.0 | MIT | MIT |
| micromark-extension-math | 3.1.0 | MIT | MIT |
| micromark-factory-destination | 2.0.1 | MIT | MIT |
| micromark-factory-label | 2.0.1 | MIT | MIT |
| micromark-factory-space | 2.0.1 | MIT | MIT |
| micromark-factory-title | 2.0.1 | MIT | MIT |
| micromark-factory-whitespace | 2.0.1 | MIT | MIT |
| micromark-util-character | 2.1.1 | MIT | MIT |
| micromark-util-chunked | 2.0.1 | MIT | MIT |
| micromark-util-classify-character | 2.0.1 | MIT | MIT |
| micromark-util-combine-extensions | 2.0.1 | MIT | MIT |
| micromark-util-decode-numeric-character-reference | 2.0.2 | MIT | MIT |
| micromark-util-decode-string | 2.0.1 | MIT | MIT |
| micromark-util-encode | 2.0.1 | MIT | MIT |
| micromark-util-html-tag-name | 2.0.1 | MIT | MIT |
| micromark-util-normalize-identifier | 2.0.1 | MIT | MIT |
| micromark-util-resolve-all | 2.0.1 | MIT | MIT |
| micromark-util-sanitize-uri | 2.0.1 | MIT | MIT |
| micromark-util-subtokenize | 2.1.0 | MIT | MIT |
| micromark-util-symbol | 2.0.1 | MIT | MIT |
| micromark-util-types | 2.0.2 | MIT | MIT |
| mlly | 1.8.1 | MIT | MIT |
| ms | 2.1.3 | MIT | MIT |
| nanoid | 5.1.16 | MIT | MIT |
| normalize-svg-path | 1.1.0 | MIT | MIT |
| object-assign | 4.1.1 | MIT | MIT |
| orderedmap | 2.1.1 | MIT | MIT |
| package-manager-detector | 1.6.0 | MIT | MIT |
| pako | 0.2.9 | MIT | MIT |
| parse-entities | 4.0.2 | MIT | MIT |
| parse-svg-path | 0.1.2 | MIT | MIT |
| parse5 | 7.3.0 | MIT | MIT |
| path-data-parser | 0.1.0 | MIT | MIT |
| pathe | 2.0.3 | MIT | MIT |
| performance-now | 2.1.0 | MIT | MIT |
| pkg-types | 1.3.1 | MIT | MIT |
| points-on-curve | 0.2.0 | MIT | MIT |
| points-on-path | 0.2.1 | MIT | MIT |
| postcss-value-parser | 4.2.0 | MIT | MIT |
| prismjs | 1.30.0 | MIT | MIT |
| process-nextick-args | 2.0.1 | MIT | MIT |
| prop-types | 15.8.1 | MIT | MIT |
| property-information | 7.1.0 | MIT | MIT |
| prosemirror-changeset | 2.3.1 | MIT | MIT |
| prosemirror-commands | 1.7.1 | MIT | MIT |
| prosemirror-dropcursor | 1.8.2 | MIT | MIT |
| prosemirror-gapcursor | 1.4.0 | MIT | MIT |
| prosemirror-history | 1.5.0 | MIT | MIT |
| prosemirror-keymap | 1.2.3 | MIT | MIT |
| prosemirror-model | 1.25.4 | MIT | MIT |
| prosemirror-schema-list | 1.5.1 | MIT | MIT |
| prosemirror-state | 1.4.4 | MIT | MIT |
| prosemirror-tables | 1.8.5 | MIT | MIT |
| prosemirror-transform | 1.11.0 | MIT | MIT |
| prosemirror-view | 1.41.6 | MIT | MIT |
| queue | 6.0.2 | MIT | MIT |
| raf | 3.4.1 | MIT | MIT |
| react | 19.2.4 | MIT | MIT |
| react-dom | 19.2.4 | MIT | MIT |
| react-is | 16.13.1 | MIT | MIT |
| react-markdown | 9.1.0 | MIT | MIT |
| readable-stream | 2.3.8 | MIT | MIT |
| regenerator-runtime | 0.13.11 | MIT | MIT |
| rehype-katex | 7.0.1 | MIT | MIT |
| rehype-raw | 7.0.0 | MIT | MIT |
| remark-gfm | 4.0.1 | MIT | MIT |
| remark-math | 6.0.0 | MIT | MIT |
| remark-parse | 11.0.0 | MIT | MIT |
| remark-rehype | 11.1.2 | MIT | MIT |
| remark-stringify | 11.0.0 | MIT | MIT |
| require-from-string | 2.0.2 | MIT | MIT |
| restructure | 3.0.2 | MIT | MIT |
| rope-sequence | 1.3.4 | MIT | MIT |
| roughjs | 4.6.6 | MIT | MIT |
| safe-buffer | 5.1.2 | MIT | MIT |
| safer-buffer | 2.1.2 | MIT | MIT |
| scheduler | 0.25.0-rc-603e6108-20241029 | MIT | MIT |
| scheduler | 0.27.0 | MIT | MIT |
| setimmediate | 1.0.5 | MIT | MIT |
| simple-swizzle | 0.2.4 | MIT | MIT |
| space-separated-tokens | 2.0.2 | MIT | MIT |
| stackblur-canvas | 2.7.0 | MIT | MIT |
| string_decoder | 1.1.1 | MIT | MIT |
| stringify-entities | 4.0.4 | MIT | MIT |
| style-mod | 4.1.3 | MIT | MIT |
| style-to-js | 1.1.21 | MIT | MIT |
| style-to-object | 1.0.14 | MIT | MIT |
| stylis | 4.3.6 | MIT | MIT |
| svg-pathdata | 6.0.3 | MIT | MIT |
| text-segmentation | 1.0.3 | MIT | MIT |
| tiny-inflate | 1.0.3 | MIT | MIT |
| tinyexec | 1.0.2 | MIT | MIT |
| trim-lines | 3.0.1 | MIT | MIT |
| trough | 2.2.0 | MIT | MIT |
| ts-dedent | 2.2.0 | MIT | MIT |
| turndown | 7.2.4 | MIT | MIT |
| turndown-plugin-gfm | 1.0.2 | MIT | MIT |
| ufo | 1.6.3 | MIT | MIT |
| underscore | 1.13.8 | MIT | MIT |
| undici-types | 7.16.0 | MIT | MIT |
| unicode-properties | 1.4.1 | MIT | MIT |
| unicode-trie | 2.0.0 | MIT | MIT |
| unified | 11.0.5 | MIT | MIT |
| unist-util-find-after | 5.0.0 | MIT | MIT |
| unist-util-is | 6.0.1 | MIT | MIT |
| unist-util-position | 5.0.0 | MIT | MIT |
| unist-util-remove-position | 5.0.0 | MIT | MIT |
| unist-util-stringify-position | 4.0.0 | MIT | MIT |
| unist-util-visit | 5.1.0 | MIT | MIT |
| unist-util-visit-parents | 6.0.2 | MIT | MIT |
| use-sync-external-store | 1.6.0 | MIT | MIT |
| util-deprecate | 1.0.2 | MIT | MIT |
| utrie | 1.0.2 | MIT | MIT |
| uuid | 14.0.1 | MIT | MIT |
| vfile | 6.0.3 | MIT | MIT |
| vfile-location | 5.0.3 | MIT | MIT |
| vfile-message | 4.0.3 | MIT | MIT |
| vite-compatible-readable-stream | 3.6.1 | MIT | MIT |
| w3c-keyname | 2.2.8 | MIT | MIT |
| web-namespaces | 2.0.1 | MIT | MIT |
| xml | 1.0.1 | MIT | MIT |
| xml-js | 1.6.11 | MIT | MIT |
| xmlbuilder | 10.1.1 | MIT | MIT |
| y-indexeddb | 9.0.12 | MIT | MIT |
| y-prosemirror | 1.3.7 | MIT | MIT |
| y-protocols | 1.0.7 | MIT | MIT |
| y-websocket | 3.0.0 | MIT | MIT |
| yjs | 13.6.29 | MIT | MIT |
| yoga-layout | 3.2.1 | MIT | MIT |
| zustand | 5.0.11 | MIT | MIT |
| zwitch | 2.0.4 | MIT | MIT |
| jszip | 3.10.1 | (MIT OR GPL-3.0-or-later) | MIT (declared: (MIT OR GPL-3.0-or-later); chosen for distribution) |
| @tauri-apps/plugin-dialog | 2.6.0 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| @tauri-apps/plugin-fs | 2.4.5 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| @tauri-apps/plugin-store | 2.4.2 | MIT OR Apache-2.0 | MIT OR Apache-2.0 |
| khroma | 2.1.0 | MIT* | MIT* |
| rgbcolor | 1.0.1 | MIT* | MIT* |
| robust-predicates | 3.0.3 | Unlicense | Unlicense |
