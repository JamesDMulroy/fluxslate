# Contributing to FluxSlate

Thanks for considering a contribution. FluxSlate is a Tauri 2 + React + TypeScript
desktop app (Rust core in `app/src-tauri`).

## Workflow

1. Read `README.md` and `CHANGELOG.md` first for the current scope and state.
2. Create a branch (`feature/<name>` or `fix/<name>`) and make your change in `app/`.
3. Run the gates before asking for review — all must be green:

   ```bash
   cd app
   npm run gate                 # tsc --noEmit + vitest
   (cd src-tauri && cargo test)
   npm run test:e2e             # Playwright
   ```

4. Open a pull request with a clear description of what changed and how you verified it.

## Rules that outrank everything else

- **Design identity is FROZEN** (GUARD posture): never change colors, spacing, layout,
  component structure, or copy tone in the live UI. Correctness/security/standards fixes
  only.
- **Offline-first**: no new network egress, no telemetry, no accounts, no unreviewed
  dependencies.
- **Honest docs only**: never mark a feature built that the gates above do not verify.

## Commit style

- Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, …), concise subject lines.
- Reference the issue you're addressing, if one exists.

## Code of Conduct

Be kind and direct; see `CODE_OF_CONDUCT.md`.
