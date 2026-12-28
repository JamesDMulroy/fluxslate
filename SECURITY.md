# Security Policy

FluxSlate is an offline-first local desktop app (Tauri 2, Rust + TypeScript). It has no
accounts, no servers, and no cloud backend.

## Supported Versions

Only the latest release receives security fixes.

## Reporting a Vulnerability

Please report security issues privately with GitHub private vulnerability reporting:
<https://github.com/JamesDMulroy/fluxslate/security/advisories/new>. Do not open a public issue for an unpatched vulnerability.

We will respond within **5 business days**. Our response will include:

* An acknowledgement of the report and confirmation of receipt.
* A description of the steps we will take to address the vulnerability.
* A timeline for the fix.

Once fixed, the vulnerability will be disclosed publicly in the release notes.

## Threat Scope

Because FluxSlate is a local app, the realistic threats are local ones. In scope:

* **Path traversal / arbitrary file access** — e.g. crafted workspace paths, symlink
  tricks, or import/paste content that escapes the workspace folder.
* **Loopback REST API abuse** — the opt-in local API (`FLUXSLATE_API=1`,
  `127.0.0.1:18425`) is gated by a per-session random `X-Api-Token`; token leakage or
  bypass is in scope.
* **Content-based attacks** — XSS/script injection through rendered Markdown or imported
  documents, and unsafe handling in the Rust core.

Out of scope:

* **Third-party dependencies** — report these upstream; do still tell us if a dependency
  issue affects FluxSlate specifically.
* **Physical access to an unlocked machine** — the app cannot defend against an attacker
  who already controls your user account.

## What to include in a report

* A clear description of the vulnerability.
* The affected version.
* Step-by-step reproduction, ideally with a proof-of-concept.

All reports are kept confidential until a fix ships.
