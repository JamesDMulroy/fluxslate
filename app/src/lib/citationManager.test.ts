import { describe, it, expect, beforeEach } from "vitest";
import {
  addCitation,
  getCitations,
  clearLibrary,
  formatCitation,
  formatInlineCitation,
  generateBibliography,
  toBibTeX,
  parseBibTeX,
  type Citation,
  type CitationStyle,
} from "./citationManager";

const STYLES: CitationStyle[] = ["apa7", "mla9", "chicago", "ieee", "harvard", "vancouver"];

const sample = (): Omit<Citation, "id" | "citeKey" | "addedAt"> => ({
  type: "article",
  title: "On the Theory of Spreadsheets",
  authors: [{ lastName: "Curie", firstName: "Marie" }],
  year: 1921,
  journal: "Journal of Computation",
  volume: "7",
  issue: "3",
  pages: "12-34",
  doi: "10.1000/xyz",
});

describe("citationManager", () => {
  beforeEach(() => clearLibrary());

  it("addCitation generates a Lastname+Year citeKey and de-duplicates", () => {
    const a = addCitation(sample());
    const b = addCitation(sample());
    expect(a.citeKey).toBe("Curie1921");
    expect(b.citeKey).toBe("Curie1921a"); // unique suffix
    expect(getCitations()).toHaveLength(2);
  });

  it("formatCitation includes author, year, and title in every style", () => {
    const c = addCitation(sample());
    for (const style of STYLES) {
      const out = formatCitation(c, style);
      expect(out, style).toContain("Curie");
      expect(out, style).toContain("1921");
      expect(out, style).toContain("Theory of Spreadsheets");
    }
  });

  it("different styles produce different output (not a single hardcoded format)", () => {
    const c = addCitation(sample());
    const outs = new Set(STYLES.map((s) => formatCitation(c, s)));
    expect(outs.size).toBeGreaterThan(1);
  });

  it("inline citation references the author/year", () => {
    const c = addCitation(sample());
    const inline = formatInlineCitation(c, "apa7");
    expect(inline).toMatch(/Curie|1921/);
  });

  it("generateBibliography returns a non-empty reference list", () => {
    addCitation(sample());
    const bib = generateBibliography("apa7");
    expect(bib.length).toBeGreaterThan(0);
    expect(bib).toContain("Curie");
  });

  it("toBibTeX -> parseBibTeX round-trips core fields", () => {
    const c = addCitation(sample());
    const bibtex = toBibTeX(c);
    expect(bibtex).toContain("@article");
    expect(bibtex).toContain("Curie");
    const parsed = parseBibTeX(bibtex);
    expect(parsed.length).toBeGreaterThanOrEqual(1);
    expect(parsed[0].title).toContain("Theory of Spreadsheets");
    expect(parsed[0].year).toBe(1921);
  });
});
