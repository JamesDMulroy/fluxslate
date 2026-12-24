import { describe, expect, it } from "vitest";
import {
  isUserEditTransaction,
  foldInsertFragments,
  insertedTextFromStepJSON,
  macroInsertContent,
  macroPlainText,
  newMacro,
  parseMacros,
  recordedFragmentFromStepJSON,
  removeMacro,
  serializeMacros,
  upsertMacro,
  type Macro,
} from "./macros";

describe("insertedTextFromStepJSON", () => {
  it("extracts a single typed character from a replace step", () => {
    const step = { stepType: "replace", from: 1, to: 1, slice: { content: [{ type: "text", text: "H" }] } };
    expect(insertedTextFromStepJSON(step)).toBe("H");
  });

  it("concatenates multiple inline text nodes", () => {
    const step = {
      stepType: "replace",
      slice: { content: [{ type: "text", text: "Hi " }, { type: "text", text: "there" }] },
    };
    expect(insertedTextFromStepJSON(step)).toBe("Hi there");
  });

  it("recurses into block content", () => {
    const step = {
      stepType: "replace",
      slice: { content: [{ type: "paragraph", content: [{ type: "text", text: "deep" }] }] },
    };
    expect(insertedTextFromStepJSON(step)).toBe("deep");
  });

  it("returns '' for a pure deletion (empty slice)", () => {
    expect(insertedTextFromStepJSON({ stepType: "replace", slice: {} })).toBe("");
    expect(insertedTextFromStepJSON({ stepType: "replace", slice: { content: [] } })).toBe("");
  });

  it("ignores non-replace steps and malformed input", () => {
    expect(insertedTextFromStepJSON({ stepType: "addMark" })).toBe("");
    expect(insertedTextFromStepJSON(null)).toBe("");
    expect(insertedTextFromStepJSON(undefined)).toBe("");
  });
});

describe("recordedFragmentFromStepJSON", () => {
  it("returns the typed text for a plain insertion", () => {
    const step = { stepType: "replace", slice: { content: [{ type: "text", text: "x" }] } };
    expect(recordedFragmentFromStepJSON(step)).toBe("x");
  });

  it("records a newline for an Enter block split (open empty block nodes)", () => {
    // splitBlock: slice is two empty paragraphs, open on both sides, no text.
    const step = {
      stepType: "replace",
      slice: { content: [{ type: "paragraph" }, { type: "paragraph" }], openStart: 1, openEnd: 1 },
    };
    expect(recordedFragmentFromStepJSON(step)).toBe("\n");
  });

  it("records a newline for a Shift+Enter hard break", () => {
    const step = { stepType: "replace", slice: { content: [{ type: "hardBreak" }] } };
    expect(recordedFragmentFromStepJSON(step)).toBe("\n");
  });

  it("returns '' for a pure deletion", () => {
    expect(recordedFragmentFromStepJSON({ stepType: "replace", slice: { content: [] } })).toBe("");
  });
});

describe("macroInsertContent", () => {
  it("emits a literal text node (no HTML parsing) so < > & round-trip", () => {
    const nodes = macroInsertContent("if (a < b) & c", false);
    expect(nodes).toEqual([{ type: "text", text: "if (a < b) & c" }]);
  });

  it("keeps newlines literal inside a single text node in a code block", () => {
    expect(macroInsertContent("line1\nline2", true)).toEqual([{ type: "text", text: "line1\nline2" }]);
  });

  it("turns newlines into hardBreak nodes outside a code block", () => {
    expect(macroInsertContent("a\nb", false)).toEqual([
      { type: "text", text: "a" },
      { type: "hardBreak" },
      { type: "text", text: "b" },
    ]);
  });

  it("never emits empty text nodes for consecutive newlines", () => {
    expect(macroInsertContent("a\n\nb", false)).toEqual([
      { type: "text", text: "a" },
      { type: "hardBreak" },
      { type: "hardBreak" },
      { type: "text", text: "b" },
    ]);
  });

  it("returns [] for empty text", () => {
    expect(macroInsertContent("", false)).toEqual([]);
  });
});

describe("foldInsertFragments", () => {
  it("folds per-keystroke fragments into one insert step", () => {
    const steps = foldInsertFragments(["H", "e", "l", "l", "o"]);
    expect(steps).toEqual([{ type: "insertText", text: "Hello" }]);
  });

  it("drops empty fragments and yields no step for all-empty input", () => {
    expect(foldInsertFragments(["", ""])).toEqual([]);
  });
});

describe("newMacro + macroPlainText", () => {
  it("trims the name, assigns an id, and drops empty steps", () => {
    const m = newMacro("  greeting  ", [{ type: "insertText", text: "Hi" }, { type: "insertText", text: "" }]);
    expect(m.name).toBe("greeting");
    expect(m.id).toMatch(/^macro-/);
    expect(m.steps).toHaveLength(1);
    expect(macroPlainText(m)).toBe("Hi");
  });
});

describe("serialize/parse round-trip", () => {
  const make = (name: string, text: string): Macro => ({
    id: `id-${name}`,
    name,
    createdAt: 1,
    steps: [{ type: "insertText", text }],
  });

  it("round-trips a macro list", () => {
    const macros = [make("a", "alpha"), make("b", "beta")];
    const round = parseMacros(serializeMacros(macros));
    expect(round).toHaveLength(2);
    expect(macroPlainText(round[0])).toBe("alpha");
  });

  it("returns [] for empty/invalid input", () => {
    expect(parseMacros(null)).toEqual([]);
    expect(parseMacros("")).toEqual([]);
    expect(parseMacros("not json")).toEqual([]);
    expect(parseMacros(JSON.stringify({ nope: 1 }))).toEqual([]);
  });

  it("drops malformed macros and steps", () => {
    const raw = JSON.stringify({
      macros: [
        make("valid", "ok"),
        { id: "x", name: "", steps: [] }, // empty name
        { id: "y", steps: [] }, // no name
        { id: "z", name: "mixed", steps: [{ type: "insertText", text: "keep" }, { type: "bogus" }] },
      ],
    });
    const parsed = parseMacros(raw);
    expect(parsed.map((m) => m.name)).toEqual(["valid", "mixed"]);
    const mixed = parsed.find((m) => m.name === "mixed")!;
    expect(mixed.steps).toHaveLength(1);
  });
});

describe("upsertMacro / removeMacro", () => {
  const base: Macro = { id: "1", name: "Beta", createdAt: 1, steps: [{ type: "insertText", text: "b" }] };

  it("adds sorted by name", () => {
    const next = upsertMacro([base], { id: "2", name: "Alpha", createdAt: 2, steps: [{ type: "insertText", text: "a" }] });
    expect(next.map((m) => m.name)).toEqual(["Alpha", "Beta"]);
  });

  it("replaces an existing macro with the same name (case-insensitive)", () => {
    const next = upsertMacro([base], { id: "3", name: "beta", createdAt: 5, steps: [{ type: "insertText", text: "B2" }] });
    expect(next).toHaveLength(1);
    expect(macroPlainText(next[0])).toBe("B2");
  });

  it("removes by id", () => {
    expect(removeMacro([base], "1")).toEqual([]);
    expect(removeMacro([base], "nope")).toHaveLength(1);
  });
});

describe("isUserEditTransaction (only user edits are recorded)", () => {
  const tr = (docChanged: boolean, meta: Record<string, unknown> = {}) => ({ docChanged, getMeta: (key: string) => meta[key] });

  it("records typing and paste", () => {
    expect(isUserEditTransaction(tr(true))).toBe(true);
    expect(isUserEditTransaction(tr(true, { uiEvent: "paste" }))).toBe(true);
  });

  it("ignores programmatic loads, Yjs sync and selection-only changes", () => {
    expect(isUserEditTransaction(tr(true, { preventUpdate: true }))).toBe(false);
    expect(isUserEditTransaction(tr(true, { "y-sync$": { isChangeOrigin: true } }))).toBe(false);
    expect(isUserEditTransaction(tr(false))).toBe(false);
  });
});
