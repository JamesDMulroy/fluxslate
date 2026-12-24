import { describe, it, expect } from "vitest";
import { analyzeReadingLevel } from "./readingLevel";

// Real unit tests for the reading-level analyzer (StatusBar consumes it). Pure text stats.
describe("analyzeReadingLevel", () => {
  it("returns the N/A zero-state for empty text", () => {
    const s = analyzeReadingLevel("");
    expect(s.words).toBe(0);
    expect(s.sentences).toBe(0);
    expect(s.level).toBe("N/A");
    expect(s.fleschEase).toBe(100);
    expect(s.readingTime).toBe(0);
  });

  it("counts words and sentences", () => {
    const s = analyzeReadingLevel("The cat sat. The dog ran! Did it?");
    expect(s.words).toBe(8);
    expect(s.sentences).toBe(3);
    expect(s.readingTime).toBeGreaterThanOrEqual(1);
    expect(typeof s.level).toBe("string");
    expect(s.level.length).toBeGreaterThan(0);
  });

  it("produces a finite grade level and bounded ease for real prose", () => {
    const s = analyzeReadingLevel(
      "Readability formulas estimate how difficult a passage is to understand. " +
      "They combine sentence length and word complexity into a single grade-level score.",
    );
    expect(Number.isFinite(s.fleschKincaid)).toBe(true);
    expect(Number.isFinite(s.gunningFog)).toBe(true);
    expect(s.fleschEase).toBeLessThanOrEqual(120);
    expect(s.words).toBeGreaterThan(10);
  });
});
