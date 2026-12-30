# FluxSlate

FluxSlate is a free, offline-first desktop app for notes, Markdown documents, and code —
a personal commonplace book that keeps your work in plain files on your own disk. Built
with Tauri 2 + React + TypeScript; current version 0.3.4.

- No accounts, no servers, no cloud sync — your workspace files stay local; a few
  optional features only make network calls if you turn them on. See `PRIVACY.md` for
  details, including the underlying
  WebView2 runtime component's independent network behavior.
- Voice typing is off until you turn it on; it uses your system's online speech service.
- Images linked from the web are not loaded until you allow them.

## Upgrading from 0.2.x to 0.3.0

- FluxSlate now reads and writes only files you choose in its own Open and Save dialogs: a file in the recent list or an open tab from 0.2.x must be opened once more with Open file.
- Settings carry over. They now live in a new file next to the old one; the old settings file is left in place and can be deleted by hand once 0.3.0 runs. If the old file was damaged, FluxSlate starts with default settings and says so once.

## Screenshots

Real UI, captured deterministically by Playwright against the app's actual components
(no mockups, nothing hand-edited).

| Populated editor | Find-in-files | Focus mode |
|---|---|---|
| ![Editor with file tree, tabs, and outline rail](docs/screenshots/prelaunch/03-workspace-populated-editor.png) | ![Find-in-files panel with grouped matches](docs/screenshots/prelaunch/05-find-in-files.png) | ![Focus mode with rails hidden](docs/screenshots/prelaunch/07-focus-mode.png) |

These are pre-launch evidence captures (dark theme, English only, synthetic fixture
data) rather than final marketing screenshots — see the matrix linked above for the full
state coverage and its documented gaps (light theme, other locales, native OS dialogs).

## Build and run

```bash
cd app
npm install
npm run tauri dev
```

## Test

```bash
cd app
npm run gate                              # tsc --noEmit + vitest
(cd src-tauri && cargo test)              # Rust side
npm run test:e2e                          # Playwright e2e
```

## Documentation

- `CHANGELOG.md` — what changed in each release.
- `customer-documents/` — overview and getting-started guides.

## Privacy

FluxSlate collects nothing. See `PRIVACY.md`.

## Known limits

- Export is PDF only: there is no HTML, Markdown, Word or LaTeX export and no Print command (export a PDF and print that).
- Code blocks inside notes are not syntax-highlighted; code files are.
- Comments cannot be added in 0.3.4; comment highlights in existing documents are kept.
- There is no split preview.

## Install

FluxSlate runs on Windows 10 and 11 (64-bit).

1. Open the Releases page of this repository and pick the newest release.
2. Download `FluxSlate_<version>_x64-setup.exe` (or the `.msi` if you prefer an MSI package).
3. Optional: compare the file's SHA-256 with the line for it in `SHA256SUMS.txt` from the same release. In PowerShell: `Get-FileHash .\FluxSlate_<version>_x64-setup.exe -Algorithm SHA256`.
4. Run the installer. The setup.exe installs for the current user and needs no administrator rights; the MSI installs for all users and asks for them.

The installers are not code-signed, so Windows SmartScreen may show "Windows protected your PC". Choose "More info", then "Run anyway". FluxSlate uses the Microsoft Edge WebView2 runtime, which Windows 11 already has; the installer fetches it if it is missing.

To remove FluxSlate, use "Installed apps" in Windows Settings.

## Updates

FluxSlate never checks for updates by itself. New versions are published on the Releases page and at https://jamesmulroy.com/git/. To update, download the new installer and run it; your files stay where they are on your disk.
