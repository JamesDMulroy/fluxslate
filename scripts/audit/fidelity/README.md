# Export Fidelity Audit

Per-element export-fidelity checks for FluxSlate. Two layers, each honest about
what it can prove in a given environment.

## Layer A — FluxSlate self-consistency (always runs; no pandoc, no browser)

The high-value, portable piece. Drives FluxSlate's own transforms over a
controlled fixture and asserts what survives:

- **Markdown round-trip** (`md -> HTML -> md`, the marked/turndown open+save
  cycle a `.md` tab performs):
  - the controlled fixture is a **stable fixed point** (repeated save/open never
    drifts), and
  - its **rendered HTML is byte-identical** before and after a cycle (zero
    rendered-content loss for the supported set), and
  - **known-lossy constructs are documented and asserted** (not silent): see
    "Known losses" below.
- **DOCX structure** (`richToDocx` -> unzip `word/document.xml` with jszip):
  headings -> Word heading styles, bold/italic/underline/strike -> run
  properties, list items -> paragraphs. Gaps are asserted too (see below).

Entry points:

- `app/src/lib/exportFidelity.ts` — headless core (fixtures, transforms,
  measurement). No DOM.
- `app/src/lib/exportFidelity.test.ts` — vitest assertions (run via
  `cd app && npx vitest run`).
- `scripts/audit/fidelity/fidelity_check.mjs` — node-runnable report
  (`node scripts/audit/fidelity/fidelity_check.mjs`); exits non-zero on failure.
  Bundles the TS entry with esbuild (already a vite dep) so no `.ts`/dep
  resolution setup is needed.

## Layer B — Cross-tool pandoc diff (environment-gated)

Runs the fixture through pandoc and, for **docx**, through FluxSlate's headless
emitter (`fidelity_check.mjs --emit-docx`), then diffs. Requires `pandoc` on
PATH.

- macOS: `brew install pandoc`; Windows: `winget install JohnMacFarlane.Pandoc`;
  Linux: distro package. PDF also needs `xelatex`.

## Run

```sh
python scripts/audit/fidelity/run_audit.py            # Layer A (+ Layer B if pandoc present)
python scripts/audit/fidelity/run_audit.py --self-only
node   scripts/audit/fidelity/fidelity_check.mjs      # Layer A only, standalone
```

## Status (honest)

- **Fixture**: complete (headings, lists, tables, code, math, links, images,
  blockquotes, footnotes, hr, task lists).
- **Layer A**: **implemented and green** — round-trip + DOCX structure are
  measured for real. This replaces the old `run_fluxslate` NotImplementedError
  stub.
- **Layer B (pandoc)**: **environment-blocked where pandoc is absent.** On the
  machine this landed on, `pandoc --version` was not found, so the cross-tool
  reference diff could not run. Layer A still fully exercises the FluxSlate side.
- **FluxSlate headless emitters**: only **docx** exists headless (`richToDocx`).
  EPUB/LaTeX have no headless export path. **PDF is browser-only** — `pdfExport.ts`
  uses jsPDF + html2canvas against a live `.ProseMirror` canvas/DOM, which cannot
  run in Node; it is reported as a capability gap, not stub-passed.

## Known losses (documented, asserted — candidate BUGFIX items)

Round-trip (marked/turndown):

- **Footnotes** — not enabled; `[^1]` survives only as escaped literal text.
- **Display math `$$...$$`** — not parsed as math; turndown doubles backslashes
  and escapes `_`, corrupting the LaTeX.
- **Inline math** — passes through as text; underscores get escaped (`$a_b$` ->
  `$a\_b$`). Math with no escapable chars (e.g. `$E=mc^2$`) does survive.
- **Strikethrough** — `~~x~~` normalized to `~x~` (content preserved, idempotent).
- **Reference links** — re-emitted inline (text + target preserved).

DOCX (`richToDocx`):

- **Lists flattened** — bullet/ordered lists become plain paragraphs with a
  literal `•`/`1.` text prefix; **no `<w:numPr>`**, so Word doesn't see real lists.
- **Headings clamped** — levels 4/5/6 all collapse to `Heading3`.
- **Tables dropped** — a table node hits the fallback and emits an empty paragraph.
- **link/code marks dropped** — only bold/italic/underline/strike are honored.

## Output

- `out/report.md` — combined Layer A + Layer B report.
- `out/pandoc.{docx,epub,pdf,tex}` — pandoc reference outputs (Layer B, when run).
- `out/fluxslate.docx` — FluxSlate's docx of the fixture (Layer B, when run).
