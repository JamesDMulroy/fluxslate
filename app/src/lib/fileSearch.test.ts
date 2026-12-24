import { describe, expect, it } from "vitest";
import {
  isProbablyBinary,
  looksBinaryPath,
  searchInFiles,
  searchInText,
  totalMatches,
} from "./fileSearch";

describe("searchInText", () => {
  it("returns [] for an empty query", () => {
    expect(searchInText("hello world", "")).toEqual([]);
  });

  it("finds every occurrence with line/column/offset", () => {
    const content = "alpha beta\nalpha gamma\n";
    const matches = searchInText(content, "alpha");
    expect(matches).toHaveLength(2);
    expect(matches[0]).toMatchObject({ line: 1, column: 1, start: 0, end: 5, index: 0 });
    expect(matches[1]).toMatchObject({ line: 2, column: 1, index: 1 });
    expect(matches[1].start).toBe(content.indexOf("alpha", 1));
    expect(matches[0].lineText).toBe("alpha beta");
    expect(matches[1].lineText).toBe("alpha gamma");
  });

  it("is case-insensitive by default and case-sensitive when asked", () => {
    expect(searchInText("Flux flux FLUX", "flux")).toHaveLength(3);
    expect(searchInText("Flux flux FLUX", "flux", { caseSensitive: true })).toHaveLength(1);
  });

  it("respects whole-word boundaries", () => {
    const content = "cat category scatter cat";
    expect(searchInText(content, "cat")).toHaveLength(4); // substring matches
    const whole = searchInText(content, "cat", { wholeWord: true });
    expect(whole).toHaveLength(2);
    expect(whole[0].column).toBe(1);
  });

  it("reports the correct column mid-line", () => {
    const [m] = searchInText("the quick brown", "quick");
    expect(m.line).toBe(1);
    expect(m.column).toBe(5); // 1-based
  });

  it("strips a trailing CR from CRLF line snippets", () => {
    const [m] = searchInText("hello\r\nworld", "hello");
    expect(m.lineText).toBe("hello");
  });
});

describe("searchInFiles", () => {
  const corpus = [
    { path: "/w/a.md", content: "shared marker here\nnothing\n" },
    { path: "/w/b.ts", content: "const x = 'shared marker';\n" },
    { path: "/w/c.md", content: "unrelated\n" },
  ];

  it("groups results by file and skips files with no match", () => {
    const results = searchInFiles(corpus, "shared marker");
    expect(results.map((r) => r.path)).toEqual(["/w/a.md", "/w/b.ts"]);
    expect(totalMatches(results)).toBe(2);
  });

  it("returns [] for an empty query", () => {
    expect(searchInFiles(corpus, "")).toEqual([]);
  });

  it("skips binary blobs defensively", () => {
    const withBinary = [{ path: "/w/bin", content: `ma${String.fromCharCode(0)}rker` }];
    expect(searchInFiles(withBinary, "marker")).toEqual([]);
  });
});

describe("binary heuristics", () => {
  it("flags binary extensions by path", () => {
    expect(looksBinaryPath("/w/logo.png")).toBe(true);
    expect(looksBinaryPath("/w/notes.md")).toBe(false);
    expect(looksBinaryPath("/w/no-ext")).toBe(false);
  });

  it("flags NUL-containing content", () => {
    expect(isProbablyBinary(`a${String.fromCharCode(0)}b`)).toBe(true);
    expect(isProbablyBinary("plain text")).toBe(false);
  });
});
