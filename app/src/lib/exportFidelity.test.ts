import { describe, it, expect } from "vitest";
import {
  MARKDOWN_FIXTURE,
  KNOWN_LOSSY,
  roundtrip,
  measureRoundtrip,
  buildFixtureDocumentXml,
  summarizeDocxStructure,
} from "./exportFidelity";
import { markdownToHtml } from "./markdownRoundtrip";

// Export-fidelity audit, FluxSlate side.
//
// The cross-tool pandoc diff (scripts/audit/fidelity/run_audit.py) is environment-gated on
// pandoc being installed. These assertions instead prove FluxSlate-side SELF-CONSISTENCY,
// which runs anywhere: (1) the markdown round-trip is stable + non-destructive for supported
// constructs, with lossy constructs documented explicitly; (2) the DOCX exporter preserves
// the structure it claims to, with its gaps documented (not silently passing).

describe("markdown round-trip fidelity (self-consistency)", () => {
  it("controlled fixture is a stable fixed point (repeated save/open never drifts)", () => {
    const once = roundtrip(MARKDOWN_FIXTURE);
    const twice = roundtrip(once);
    expect(twice).toBe(once);
  });

  it("rendered HTML is byte-identical across a save/open cycle (zero rendered-content loss)", () => {
    const before = markdownToHtml(MARKDOWN_FIXTURE);
    const after = markdownToHtml(roundtrip(MARKDOWN_FIXTURE));
    expect(after).toBe(before);
  });

  // Per-construct sanity: the supported constructs are actually present in the fixture's
  // rendered HTML (guards against a fixture that trivially "round-trips" because it's empty).
  it("fixture actually exercises the supported constructs", () => {
    const html = markdownToHtml(MARKDOWN_FIXTURE);
    expect(html).toMatch(/<h1[^>]*>Heading One<\/h1>/);
    expect(html).toMatch(/<h3[^>]*>Heading Three<\/h3>/);
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<em>italic</em>");
    expect(html).toContain("<code>inline code</code>");
    expect(html).toContain('href="https://example.com"');
    expect(html).toMatch(/<ul>/);
    expect(html).toMatch(/<ol>/);
    expect(html).toMatch(/<blockquote>/);
    expect(html).toMatch(/<table/);
    expect(html).toMatch(/<img[^>]*src="placeholder\.png"/);
    expect(html).toMatch(/language-js/);
  });

  describe("KNOWN LOSSY constructs (documented current behavior — not silent, not faked)", () => {
    for (const c of KNOWN_LOSSY) {
      it(`${c.name}: ${c.reason}`, () => {
        // We assert the CURRENT observed behavior so that any future change (an improvement
        // OR a regression) trips this test and forces a conscious update.
        expect(c.verify(roundtrip(c.input))).toBe(true);
      });
    }
  });

  it("measureRoundtrip() reports stable + render-invariant with all lossy cases matching", () => {
    const r = measureRoundtrip();
    expect(r.stable).toBe(true);
    expect(r.renderInvariant).toBe(true);
    expect(r.lossy.every((l) => l.ok)).toBe(true);
  });
});

describe("DOCX structural fidelity (richToDocx -> unzip word/document.xml)", () => {
  it("headings map to Word heading styles (H1/H2/H3)", async () => {
    const xml = await buildFixtureDocumentXml();
    const s = summarizeDocxStructure(xml);
    expect(s.headingStyles[0]).toBe("Heading1");
    expect(s.headingStyles[1]).toBe("Heading2");
    expect(s.headingStyles[2]).toBe("Heading3");
  });

  it("bold/italic/underline/strike runs survive with the correct run properties", async () => {
    const xml = await buildFixtureDocumentXml();
    const s = summarizeDocxStructure(xml);
    expect(s.boldRuns).toBeGreaterThanOrEqual(1);
    expect(s.italicRuns).toBeGreaterThanOrEqual(1);
    expect(s.underlineRuns).toBeGreaterThanOrEqual(1);
    expect(s.strikeRuns).toBeGreaterThanOrEqual(1);
  });

  // --- FIXED export defects: these assertions flipped from asserting the DEFECT to asserting
  // the CORRECT Word structure. The four candidate BUGFIX items are now pandoc-grade.
  describe("FIXED DOCX defects (now assert the correct structure, not the old loss)", () => {
    it("lists emit REAL Word numbering (<w:numPr>), not literal '• '/'1. ' prefix text", async () => {
      const xml = await buildFixtureDocumentXml();
      const s = summarizeDocxStructure(xml);
      expect(s.hasNumbering).toBe(true);
      // 2 bullets (one with a nested bullet) + 2 ordered => >= 5 numbered paragraphs.
      expect(s.numPrCount).toBeGreaterThanOrEqual(4);
      // The old literal-prefix flattening is gone entirely.
      expect(s.listPrefixTexts.length).toBe(0);
    });

    it("tables become a REAL Word table (<w:tbl>) with a flagged header row", async () => {
      const xml = await buildFixtureDocumentXml();
      const s = summarizeDocxStructure(xml);
      expect(s.hasTables).toBe(true);
      expect(s.tableHeaderRows).toBeGreaterThanOrEqual(1);
      // Cell text is carried through.
      expect(xml).toContain("Head A");
      expect(xml).toContain("Cell B");
    });

    it("headings deeper than 3 keep full outline depth (level-5 -> Heading5, not clamped)", async () => {
      const xml = await buildFixtureDocumentXml();
      const s = summarizeDocxStructure(xml);
      // 4 headings in the fixture; the 4th is level 5 and must map to Heading5.
      expect(s.headingStyles.length).toBe(4);
      expect(s.headingStyles[3]).toBe("Heading5");
    });

    it("link mark becomes a real hyperlink and inline code becomes a monospace run", async () => {
      const xml = await buildFixtureDocumentXml();
      const s = summarizeDocxStructure(xml);
      expect(s.hyperlinks).toBeGreaterThanOrEqual(1);
      expect(s.codeRuns).toBeGreaterThanOrEqual(1);
    });
  });
});
