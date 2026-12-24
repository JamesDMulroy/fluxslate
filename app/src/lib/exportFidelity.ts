// Headless export-fidelity core.
//
// This module has NO DOM/browser dependency: it drives the pure transforms behind
// FluxSlate's markdown round-trip (marked/turndown) and its DOCX exporter (docx lib),
// then measures what survives. It is shared by:
//   - app/src/lib/exportFidelity.test.ts  (vitest assertions)
//   - scripts/audit/fidelity/fidelity_check.mjs  (node-runnable audit that reports)
//
// The cross-tool pandoc diff (see scripts/audit/fidelity/run_audit.py) needs pandoc on
// PATH and remains environment-gated. The self-consistency measured here — round-trip
// stability + DOCX structural survival — is real and runs anywhere Node runs.
import JSZip from "jszip";
import { markdownToHtml, htmlToMarkdown } from "./markdownRoundtrip";
import { richToDocx } from "./docxUtils";

// ---------------------------------------------------------------------------
// Markdown round-trip fidelity
// ---------------------------------------------------------------------------

/** Full md -> HTML -> md round-trip (the open/save cycle a .md tab performs). */
export const roundtrip = (md: string): string => htmlToMarkdown(markdownToHtml(md));

/**
 * Controlled fixture of constructs that FluxSlate's round-trip preserves LOSSLESSLY.
 * "Lossless" here has a precise, testable meaning (see measureRoundtrip):
 *   1. stable  — roundtrip(roundtrip(x)) === roundtrip(x); repeated save/open never drifts.
 *   2. render-invariant — markdownToHtml(x) === markdownToHtml(roundtrip(x)); the rendered
 *      HTML is byte-identical before and after a save/open cycle (zero rendered content loss).
 * Cosmetic markdown-source differences (list-marker padding, HR glyph) are expected and do
 * NOT count as loss because the rendered document is identical.
 */
export const MARKDOWN_FIXTURE = `# Heading One

## Heading Two

### Heading Three

Paragraph with **bold**, _italic_, \`inline code\`, and a [link](https://example.com).

- Item one
- Item two
  - Nested under two
- Item three

1. First
2. Second

> A quoted line.

\`\`\`js
const x = 1;
\`\`\`

| Col A | Col B |
| --- | --- |
| left | right |

An image ![alt](placeholder.png "title").`;

/**
 * Constructs the round-trip does NOT preserve faithfully. Documented explicitly so a
 * regression that silently changes this behavior (better OR worse) is caught, and so the
 * gaps are honest rather than hidden. `note` describes the CURRENT observed output; `verify`
 * asserts the specific loss (avoids brittle byte-for-byte escape matching for LaTeX cases).
 */
export const KNOWN_LOSSY: ReadonlyArray<{
  name: string;
  input: string;
  note: string;
  verify: (actual: string) => boolean;
  reason: string;
}> = [
  {
    name: "footnotes",
    input: "Text.[^1]\n\n[^1]: The body.",
    note: "Text.\\[^1\\] ... \\[^1\\]: The body.",
    verify: (a) => a === "Text.\\[^1\\]\n\n\\[^1\\]: The body.",
    reason:
      "Footnote syntax is not enabled in marked/turndown; the ref and definition survive only as escaped literal text.",
  },
  {
    name: "display-math",
    input: "$$\n\\int_0^1 x^2 dx = \\frac13\n$$",
    note: "backslashes get doubled (\\int -> \\\\int) and the subscript '_' is escaped to '\\_'",
    // Demonstrates corruption: turndown escapes the source, doubling LaTeX backslashes and
    // escaping the subscript underscore, so the expression no longer parses as the original.
    verify: (a) => a.includes("$$") && a.includes("\\_0") && a.includes("\\\\int"),
    reason:
      "$$...$$ is not parsed as math; the block goes through turndown as text, doubling backslashes and escaping underscores, corrupting the expression.",
  },
  {
    name: "inline-math-underscore",
    input: "Var $a_b$ end.",
    note: "Var $a\\_b$ end.",
    verify: (a) => a === "Var $a\\_b$ end.",
    reason:
      "Inline $...$ is passed through as text; an underscore inside is escaped to \\_, which breaks the LaTeX. Inline math with no escapable chars (e.g. $E=mc^2$) does survive.",
  },
  {
    name: "strikethrough-delimiter",
    input: "~~struck~~",
    note: "~struck~ (single tilde)",
    verify: (a) => a === "~struck~",
    reason:
      "turndown-plugin-gfm emits single-tilde strikethrough. Content is preserved and the result is idempotent, but the ~~ delimiter is normalized to ~.",
  },
  {
    name: "reference-link-normalized",
    input: "A [ref link][r]\n\n[r]: https://example.com/ref",
    note: "A [ref link](https://example.com/ref)",
    verify: (a) => a === "A [ref link](https://example.com/ref)",
    reason:
      "Reference-style links are re-emitted inline. Link text and target are preserved (no loss), but the reference form is not round-tripped.",
  },
];

export interface RoundtripReport {
  stable: boolean;
  renderInvariant: boolean;
  lossy: Array<{ name: string; ok: boolean; actual: string; note: string; reason: string }>;
}

/** Measure round-trip fidelity of the controlled fixture + the documented lossy set. */
export function measureRoundtrip(): RoundtripReport {
  const once = roundtrip(MARKDOWN_FIXTURE);
  const twice = roundtrip(once);
  const stable = once === twice;
  const renderInvariant = markdownToHtml(MARKDOWN_FIXTURE) === markdownToHtml(once);
  const lossy = KNOWN_LOSSY.map((c) => {
    const actual = roundtrip(c.input);
    return { name: c.name, ok: c.verify(actual), actual, note: c.note, reason: c.reason };
  });
  return { stable, renderInvariant, lossy };
}

// ---------------------------------------------------------------------------
// DOCX structural fidelity
// ---------------------------------------------------------------------------

/**
 * TipTap-JSON fixture mirroring the constructs richToDocx (docxUtils) understands:
 * headings (incl. deep levels 4/5/6), paragraph text with bold/italic/underline/strike
 * plus link and inline-code marks, bullet/ordered lists (with a nested sub-list), and a
 * table with a marked header row. It exercises the now-fixed export paths (real Word
 * numbering, deep headings, real tables, hyperlink + monospace runs) so the audit measures
 * genuine structure rather than a flattened approximation.
 */
export const TIPTAP_FIXTURE = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Title H1" }] },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Section H2" }] },
    { type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "Sub H3" }] },
    { type: "heading", attrs: { level: 5 }, content: [{ type: "text", text: "Deep H5" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "plain " },
        { type: "text", marks: [{ type: "bold" }], text: "bold" },
        { type: "text", text: " " },
        { type: "text", marks: [{ type: "italic" }], text: "italic" },
        { type: "text", text: " " },
        { type: "text", marks: [{ type: "underline" }], text: "under" },
        { type: "text", text: " " },
        { type: "text", marks: [{ type: "strike" }], text: "struck" },
        { type: "text", text: " " },
        {
          type: "text",
          marks: [{ type: "link", attrs: { href: "https://example.com" } }],
          text: "a link",
        },
        { type: "text", text: " " },
        { type: "text", marks: [{ type: "code" }], text: "code()" },
      ],
    },
    {
      type: "bulletList",
      content: [
        {
          type: "listItem",
          content: [
            { type: "paragraph", content: [{ type: "text", text: "Bullet one" }] },
            {
              type: "bulletList",
              content: [
                {
                  type: "listItem",
                  content: [{ type: "paragraph", content: [{ type: "text", text: "Nested bullet" }] }],
                },
              ],
            },
          ],
        },
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Bullet two" }] }] },
      ],
    },
    {
      type: "orderedList",
      content: [
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Ordered one" }] }] },
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Ordered two" }] }] },
      ],
    },
    {
      type: "table",
      content: [
        {
          type: "tableRow",
          content: [
            { type: "tableHeader", content: [{ type: "paragraph", content: [{ type: "text", text: "Head A" }] }] },
            { type: "tableHeader", content: [{ type: "paragraph", content: [{ type: "text", text: "Head B" }] }] },
          ],
        },
        {
          type: "tableRow",
          content: [
            { type: "tableCell", content: [{ type: "paragraph", content: [{ type: "text", text: "Cell A" }] }] },
            { type: "tableCell", content: [{ type: "paragraph", content: [{ type: "text", text: "Cell B" }] }] },
          ],
        },
      ],
    },
  ],
};

/** Build the fixture .docx buffer via the real richToDocx exporter. */
export async function buildFixtureDocxBuffer(): Promise<Uint8Array> {
  return richToDocx(JSON.stringify(TIPTAP_FIXTURE), "Fidelity Fixture");
}

/** Build the fixture .docx and return its word/document.xml as a string. */
export async function buildFixtureDocumentXml(): Promise<string> {
  return docxDocumentXml(await buildFixtureDocxBuffer());
}

/** Unzip a .docx buffer and return the primary word/document.xml part. */
export async function docxDocumentXml(buffer: Uint8Array): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const entry = zip.file("word/document.xml");
  if (!entry) throw new Error("word/document.xml missing from docx package");
  return entry.async("string");
}

export interface DocxStructure {
  headingStyles: string[]; // e.g. ["Heading1","Heading2","Heading3","Heading5"]
  boldRuns: number; // runs with <w:b/> (active, not w:val="false")
  italicRuns: number; // runs with <w:i/>
  underlineRuns: number; // runs with <w:u .../>
  strikeRuns: number; // runs with active <w:strike/>
  listPrefixTexts: string[]; // literal bullet/number prefixes emitted as text (should be empty now)
  hasNumbering: boolean; // real Word list numbering (<w:numPr>)
  hasTables: boolean; // real Word tables (<w:tbl>)
  numPrCount: number; // count of list paragraphs carrying <w:numPr>
  tableHeaderRows: number; // rows flagged as header rows (<w:tblHeader/>)
  hyperlinks: number; // real Word hyperlinks (<w:hyperlink ...>)
  codeRuns: number; // runs styled monospace (Courier New) for inline code
}

/** Parse the structural fingerprint of a document.xml relevant to export fidelity. */
export function summarizeDocxStructure(xml: string): DocxStructure {
  const headingStyles = [...xml.matchAll(/<w:pStyle w:val="(Heading\d)"\/>/g)].map((m) => m[1]);
  // Active marks only: docx writes <w:b w:val="false"/> for negated marks, and a bare
  // <w:b/> for an active one. Count only the bare (active) form.
  const boldRuns = (xml.match(/<w:b\/>/g) ?? []).length;
  const italicRuns = (xml.match(/<w:i\/>/g) ?? []).length;
  const underlineRuns = (xml.match(/<w:u\b[^>]*\/>/g) ?? []).length;
  const strikeRuns = (xml.match(/<w:strike\/>/g) ?? []).length;
  const listPrefixTexts = [...xml.matchAll(/<w:t xml:space="preserve">(•\s|\d+\.\s)<\/w:t>/g)].map(
    (m) => m[1].trim()
  );
  const numPrCount = (xml.match(/<w:numPr>/g) ?? []).length;
  // Active header rows only: docx writes a bare <w:tblHeader/> for a header row and
  // <w:tblHeader w:val="false"/> for a non-header row; count only the bare (active) form.
  const tableHeaderRows = (xml.match(/<w:tblHeader\/>/g) ?? []).length;
  const hyperlinks = (xml.match(/<w:hyperlink\b/g) ?? []).length;
  const codeRuns = (xml.match(/<w:rFonts\b[^>]*w:ascii="Courier New"/g) ?? []).length;
  return {
    headingStyles,
    boldRuns,
    italicRuns,
    underlineRuns,
    strikeRuns,
    listPrefixTexts,
    hasNumbering: /<w:numPr>/.test(xml),
    hasTables: /<w:tbl>/.test(xml),
    numPrCount,
    tableHeaderRows,
    hyperlinks,
    codeRuns,
  };
}

/**
 * DOCX structural gaps that remain REAL and DOCUMENTED (richToDocx in docxUtils.ts):
 * surfaced by the audit rather than hidden. The four original candidate BUGFIX items
 * (list numbering, heading depth, tables, link/code marks) have been FIXED and moved to
 * DOCX_RESOLVED below; this list holds only gaps that are still genuinely unfixed.
 */
export const DOCX_KNOWN_GAPS: ReadonlyArray<{ name: string; reason: string }> = [
  {
    name: "unsupported-block-nodes-dropped",
    reason:
      "Block nodes richToDocx does not model (blockquote, codeBlock, image, horizontalRule, …) still hit the fallback branch and emit a single empty paragraph. Not exercised by the fixture; documented so it stays visible.",
  },
];

/**
 * DOCX structural defects that WERE real and are now FIXED. The audit asserts the CORRECT
 * structure for each (see runFidelityAudit): an improvement here trips the old defect
 * assertion by design, which is why these flipped from gaps to guarantees.
 */
export const DOCX_RESOLVED: ReadonlyArray<{ name: string; reason: string }> = [
  {
    name: "lists-real-numbering",
    reason:
      "bulletList/orderedList now emit real Word numbering (<w:numPr>) via a per-list numbering definition — Word treats them as real lists (indentation, restart per ordered list, re-numbering on edit); nested lists carry nested levels. No literal '• '/'1. ' prefix text.",
  },
  {
    name: "headings-full-depth",
    reason:
      "Heading levels 1..6 map to Word Heading1..Heading6 (levels 4/5/6 no longer clamp to Heading3), preserving outline depth.",
  },
  {
    name: "tables-real",
    reason:
      "A TipTap table node becomes a real Word table (<w:tbl> rows/cells) carrying cell text, with a header row flagged (<w:tblHeader/>) when the model marks one.",
  },
  {
    name: "link-and-code-marks-honored",
    reason:
      "Run building honors link (ExternalHyperlink → real <w:hyperlink>) and inline code (monospace Courier New run) in addition to bold/italic/underline/strike.",
  },
];

// ---------------------------------------------------------------------------
// Aggregate audit (used by the node-runnable script)
// ---------------------------------------------------------------------------

export interface FidelityAudit {
  ok: boolean; // true iff the self-consistency guarantees held
  roundtrip: RoundtripReport;
  docx: DocxStructure;
  lines: string[]; // human-readable report
}

/** Run the full FluxSlate-side self-consistency audit and produce a report. */
export async function runFidelityAudit(): Promise<FidelityAudit> {
  const rt = measureRoundtrip();
  const xml = await buildFixtureDocumentXml();
  const docx = summarizeDocxStructure(xml);

  const lines: string[] = [];
  const check = (label: string, pass: boolean, detail = "") =>
    lines.push(`  ${pass ? "PASS" : "FAIL"}  ${label}${detail ? " — " + detail : ""}`);

  lines.push("# FluxSlate export-fidelity self-consistency audit");
  lines.push("");
  lines.push("## 1. Markdown round-trip (md -> HTML -> md)");
  check("controlled fixture is a stable fixed point", rt.stable);
  check("rendered HTML is invariant across a save/open cycle", rt.renderInvariant);
  lines.push("  Documented lossy constructs (current behavior asserted, not hidden):");
  for (const l of rt.lossy) {
    check(`lossy:${l.name} matches documented behavior`, l.ok);
    lines.push(`         reason: ${l.reason}`);
  }

  lines.push("");
  lines.push("## 2. DOCX structure (richToDocx -> unzip word/document.xml)");
  check(
    "headings map to Word heading styles (full depth, incl. deep levels)",
    docx.headingStyles.length >= 4 &&
      docx.headingStyles[0] === "Heading1" &&
      docx.headingStyles[1] === "Heading2" &&
      docx.headingStyles[2] === "Heading3",
    `styles: ${docx.headingStyles.join(",")}`
  );
  check("bold run survives (<w:b/>)", docx.boldRuns >= 1, `${docx.boldRuns} bold run(s)`);
  check("italic run survives (<w:i/>)", docx.italicRuns >= 1, `${docx.italicRuns} italic run(s)`);
  check("underline run survives (<w:u/>)", docx.underlineRuns >= 1, `${docx.underlineRuns} underline run(s)`);
  check("strike run survives (<w:strike/>)", docx.strikeRuns >= 1, `${docx.strikeRuns} strike run(s)`);

  lines.push("  Now-correct DOCX structure (previously documented as gaps, now FIXED):");
  check(
    "deep heading keeps its outline depth (level 5 -> Heading5, not clamped to Heading3)",
    docx.headingStyles[3] === "Heading5",
    `4th heading style: ${docx.headingStyles[3] ?? "(missing)"}`
  );
  check(
    "lists emit real Word numbering (<w:numPr>)",
    docx.hasNumbering && docx.numPrCount >= 4,
    `${docx.numPrCount} numbered paragraph(s)`
  );
  check("no literal bullet/number prefix text remains", docx.listPrefixTexts.length === 0);
  check("table node becomes a real Word table (<w:tbl>)", docx.hasTables);
  check("table header row is flagged (<w:tblHeader/>)", docx.tableHeaderRows >= 1, `${docx.tableHeaderRows} header row(s)`);
  check("link mark becomes a real hyperlink (<w:hyperlink>)", docx.hyperlinks >= 1, `${docx.hyperlinks} hyperlink(s)`);
  check("inline code becomes a monospace run (Courier New)", docx.codeRuns >= 1, `${docx.codeRuns} code run(s)`);
  for (const r of DOCX_RESOLVED) lines.push(`         fixed:${r.name} — ${r.reason}`);

  if (DOCX_KNOWN_GAPS.length > 0) {
    lines.push("  Documented DOCX gaps still genuinely unfixed (not exercised by fixture):");
    for (const g of DOCX_KNOWN_GAPS) lines.push(`         gap:${g.name} — ${g.reason}`);
  }

  // "ok" reflects the self-consistency guarantees + the now-correct DOCX structure holding.
  const ok =
    rt.stable &&
    rt.renderInvariant &&
    rt.lossy.every((l) => l.ok) &&
    docx.headingStyles[0] === "Heading1" &&
    docx.headingStyles[3] === "Heading5" &&
    docx.boldRuns >= 1 &&
    docx.italicRuns >= 1 &&
    docx.underlineRuns >= 1 &&
    docx.strikeRuns >= 1 &&
    docx.hasNumbering &&
    docx.numPrCount >= 4 &&
    docx.listPrefixTexts.length === 0 &&
    docx.hasTables &&
    docx.tableHeaderRows >= 1 &&
    docx.hyperlinks >= 1 &&
    docx.codeRuns >= 1;

  lines.push("");
  lines.push(`## Result: ${ok ? "PASS (self-consistency held)" : "FAIL"}`);
  return { ok, roundtrip: rt, docx, lines };
}
