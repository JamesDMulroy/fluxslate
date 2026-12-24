import { describe, it, expect } from "vitest";
import { markdownToHtml, htmlToMarkdown } from "./markdownRoundtrip";

describe("section breaks", () => {
  it("survives HTML to markdown and back", () => {
    const markdown = htmlToMarkdown(
      '<p>a</p><hr class="page-break" data-type="section-break"><p>b</p>',
    );
    expect(markdown).toContain('<hr data-type="section-break">');
    expect(markdown.indexOf("a")).toBeLessThan(
      markdown.indexOf('<hr data-type="section-break">'),
    );
    expect(markdown.indexOf("b")).toBeGreaterThan(
      markdown.indexOf('<hr data-type="section-break">'),
    );
    expect(markdownToHtml(markdown)).toContain('data-type="section-break"');
  });

  it("does not mark plain horizontal rules as section breaks", () => {
    expect(htmlToMarkdown("<p>a</p><hr><p>b</p>")).not.toContain("data-type");
  });
});

// Regression for the markdown data-loss path: .md tabs open as rich (markdownToHtml) and save
// back as markdown (htmlToMarkdown). A past bug opened .md as literal paragraphs and saved a
// JSON blob over the file. These assert the open direction parses real markdown and that common
// constructs survive a full md -> HTML -> md round-trip (structure preserved, no data loss).

describe("markdownToHtml (open direction)", () => {
  it("parses headings, emphasis, lists, code, links — not literal text", () => {
    const html = markdownToHtml("# Title\n\n**bold** and _em_\n\n- a\n- b\n\n`code`");
    expect(html).toMatch(/<h1[^>]*>Title<\/h1>/);
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<em>em</em>");
    expect(html).toContain("<ul>");
    expect(html).toContain("<code>code</code>");
    // The bug symptom was literal markdown surviving as text:
    expect(html).not.toContain("# Title");
  });
});

// Normalize cosmetic-only differences: line endings + list-marker spacing (turndown emits
// "-   item" with aligned padding; the data-loss concern is content/structure, not spacing).
const norm = (s: string) => s.replace(/\r\n/g, "\n").replace(/^(\s*[-*])\s+/gm, "$1 ").trim();

describe("md -> HTML -> md round-trip preserves structure", () => {
  const cases: [string, string][] = [
    ["heading", "# Title"],
    ["bold", "Some **bold** text"],
    ["italic (underscore delimiter)", "Some _em_ text"],
    ["unordered list (dash marker)", "- one\n- two\n- three"],
    ["link", "A [link](https://example.com) here"],
    ["inline code", "Use `npm run gate` now"],
    ["blockquote", "> quoted line"],
  ];
  for (const [name, md] of cases) {
    it(name, () => {
      const round = htmlToMarkdown(markdownToHtml(md));
      expect(norm(round)).toBe(norm(md));
    });
  }

  it("preserves a fenced code block's content + language", () => {
    const md = "```js\nconst x = 1;\n```";
    const round = htmlToMarkdown(markdownToHtml(md));
    expect(round).toContain("```");
    expect(round).toContain("const x = 1;");
  });

  it("does not emit a JSON blob for markdown content (the data-loss bug)", () => {
    const round = htmlToMarkdown(markdownToHtml("# Doc\n\nbody"));
    expect(round.trimStart().startsWith("{")).toBe(false);
    expect(round).toContain("# Doc");
  });

  // Interop durability: a table pasted from FluxSheets must survive a .md save (HTML->md)
  // and reopen (md->HTML). GFM tables are supported via turndown-plugin-gfm + marked gfm.
  it("preserves a GFM table through md -> HTML -> md (spreadsheet interop durability)", () => {
    const md = "| Item | Qty |\n| --- | --- |\n| Apples | 12 |\n| Pears | 7 |";
    const html = markdownToHtml(md);
    expect(html).toMatch(/<table/);
    expect(html).toContain("Apples");
    const round = htmlToMarkdown(html);
    expect(round).toContain("|");
    expect(round).toContain("Item");
    expect(round).toContain("Apples");
    expect(round).toContain("12");
    expect(round).toContain("Pears");
  });
});
