import { describe, expect, it } from "vitest";
import { countWords, extractPlainText, goalProgress } from "./wordCount";

describe("extractPlainText", () => {
  it("returns plain text and markdown verbatim", () => {
    expect(extractPlainText("hello world")).toBe("hello world");
    expect(extractPlainText("# Heading\n\nBody text")).toBe("# Heading\n\nBody text");
  });

  it("walks TipTap/ProseMirror JSON for its text nodes (rich doc)", () => {
    const doc = JSON.stringify({
      type: "doc",
      content: [
        { type: "heading", content: [{ type: "text", text: "Title" }] },
        { type: "paragraph", content: [{ type: "text", text: "one two" }, { type: "text", text: "three" }] },
      ],
    });
    // isRichDoc=true → walk the TipTap doc for its prose leaves.
    expect(extractPlainText(doc, true)).toContain("Title");
    expect(countWords(doc, true)).toBe(4); // Title one two three
  });

  it("falls back to raw counting for a rich doc whose JSON has no prose nodes", () => {
    const config = JSON.stringify({ a: 1, b: 2 });
    // No text leaves → treated as raw text, not zero (even as a rich doc).
    expect(extractPlainText(config, true)).toBe(config);
  });

  it("counts a plain/code JSON tab verbatim, not just its TipTap-shaped fragments", () => {
    // A CMS/localization export opened as a plain .json file: it coincidentally
    // matches the {content:[{text}]} shape, but it is NOT a FluxSlate rich doc
    // (isRichDoc=false), so every token counts — the real words are not dropped
    // in favour of the single "text" fragment.
    const cms = `{
  "content": [ { "text": "only one fragment" } ],
  "meta": "extra payload here"
}`;
    // Raw counting sees braces, keys and every string token — far more than the
    // three words hidden inside the "text" node.
    expect(countWords(cms, false)).toBeGreaterThan(3);
    // Sanity: as a rich doc the same bytes would collapse to just the fragment.
    expect(countWords(cms, true)).toBe(3);
  });

  it("handles empty content", () => {
    expect(extractPlainText("")).toBe("");
    expect(countWords("")).toBe(0);
  });
});

describe("countWords", () => {
  it("counts whitespace-delimited words for plain text", () => {
    expect(countWords("the quick brown fox")).toBe(4);
  });

  it("collapses runs of whitespace and trims", () => {
    expect(countWords("  spaced   out \n\n text  ")).toBe(3);
  });

  it("counts code tokens for a code tab", () => {
    expect(countWords("const a = 1;\nconst b = 2;\n")).toBe(8);
  });
});

describe("goalProgress", () => {
  it("computes percent, remaining and incomplete state below goal", () => {
    const p = goalProgress(120, 500);
    expect(p.percent).toBe(24);
    expect(p.remaining).toBe(380);
    expect(p.complete).toBe(false);
  });

  it("clamps percent to 100 and flags completion at/over the goal", () => {
    expect(goalProgress(500, 500)).toMatchObject({ percent: 100, remaining: 0, complete: true });
    const over = goalProgress(650, 500);
    expect(over.percent).toBe(100);
    expect(over.remaining).toBe(0);
    expect(over.complete).toBe(true);
  });

  it("treats a zero or negative goal as no goal", () => {
    expect(goalProgress(10, 0)).toMatchObject({ goal: 0, percent: 0, complete: false });
    expect(goalProgress(10, -5)).toMatchObject({ goal: 0, complete: false });
  });
});
