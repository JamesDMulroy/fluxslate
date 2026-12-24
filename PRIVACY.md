# FluxSlate Privacy Policy

_Last reviewed: 2026-08-25_

**Short version: FluxSlate has no analytics, advertising, telemetry, automatic crash
reporting, or SummitFlux cloud sync. Your files stay on your machine unless you tell
the app to use a network feature described below.**

## What stays on your machine

FluxSlate is an offline-first desktop app. Your notes, documents, and code are plain
files in a folder you choose on your own disk. There are no accounts, no sign-in, no
analytics, no advertising, no telemetry, and no automatic crash reporting. There is no
SummitFlux cloud sync in this build. Your workspace files are never read, uploaded, or
synced anywhere unless you invoke one of the network features below.

## Microsoft Edge WebView2 runtime

FluxSlate's desktop shell is built on Microsoft Edge WebView2, an OS-vendor
component that Microsoft ships and updates independently of FluxSlate. The
claims above describe FluxSlate's own product code: our code makes no telemetry
or analytics calls and we run no SummitFlux cloud sync. They do not describe the
embedded WebView2 runtime itself.

A limited, non-elevated trace of a debug build during launch and idle found
outbound HTTPS connections owned by WebView2 child processes, while no sockets
were attributed to the FluxSlate application process. The traffic was not
packet-inspected, so the trace does not establish its endpoints' identities,
purpose, contents, or whether application data was involved. A current,
installed-production capture with stronger attribution is still pending.

## Network features you have to invoke yourself

Apart from the WebView2 runtime activity described above, FluxSlate product
features initiate network connections only when you use one of these features:

- **Clipping pasted content.** Pasting from the clipboard as a clip makes no network
  request.
- **Remote images in documents.** Remote images are not loaded until you choose "Load
  remote images in this document" (remembered for that document on this computer) or
  turn on always load in About FluxSlate. When they load, your computer contacts the
  image's host.
- **Voice typing (off until you turn it on).** When on, your recorded audio goes to
  your operating system's online speech service (on Windows: Microsoft; on macOS:
  Apple) to be turned into text. FluxSlate does not store or send it anywhere else.

## Optional local-only features

Two features are **off by default** and only start when you explicitly enable them:

- `FLUXSLATE_API=1` — a local REST API that listens on the loopback interface only
  (`127.0.0.1:18425`) and requires a per-session random token (`X-Api-Token`). It is
  not reachable from other machines and never contacts SummitFlux.
- `FLUXSLATE_COLLAB=1` — collaboration is off unless you start the app with this
  variable. When enabled, it only connects windows on this computer through the
  local loopback interface. It never contacts SummitFlux.

## Data deletion and uninstall

Your data is yours: delete the files. Uninstalling the app does not delete your
workspace folder. Uninstall does not automatically clear items FluxSlate stored
outside your workspace, such as app settings/cache under `%APPDATA%`/`%LOCALAPPDATA%`
or items kept in your OS keychain — if you want those gone, remove them yourself (the
installer's clean-install prompt clears the settings folders).

## Contact

Questions about this policy: open an issue or contact the maintainer via the channels
in `SUPPORT.md`.
