import { describe, it, expect } from "vitest";
import {
  detectLanguage,
  getFileExtension,
  isDocxPath,
  isNativeFluxDocumentPath,
  isLegacyFluxDocumentPath,
  isAnyFluxDocumentPath,
  filenameFromPath,
} from "./fileTypes";

// First REAL unit tests for FluxSlate (the prior 68 *.test.ts were hallucinated Python/garbage
// stubs that never ran — removed). fileTypes is pure: language detection + path classification.
describe("detectLanguage", () => {
  it("maps known extensions to languages (case-insensitive)", () => {
    expect(detectLanguage("a.ts")).toBe("typescript");
    expect(detectLanguage("A.TSX")).toBe("typescript");
    expect(detectLanguage("notes.md")).toBe("markdown");
    expect(detectLanguage("script.py")).toBe("python");
    expect(detectLanguage("style.css")).toBe("css");
    expect(detectLanguage("page.html")).toBe("html");
    expect(detectLanguage("data.json")).toBe("json");
  });
  it("falls back to plaintext for unknown/extensionless", () => {
    expect(detectLanguage("README")).toBe("plaintext");
    expect(detectLanguage("file.unknownext")).toBe("plaintext");
    expect(detectLanguage("notes.txt")).toBe("plaintext");
  });
});

describe("getFileExtension round-trips with detectLanguage", () => {
  for (const lang of ["html", "css", "javascript", "typescript", "json", "markdown", "python"] as const) {
    it(`${lang} → ext → language`, () => {
      const ext = getFileExtension(lang);
      expect(ext.startsWith(".")).toBe(true);
      expect(detectLanguage(`file${ext}`)).toBe(lang);
    });
  }
});

describe("flux/docx path classification", () => {
  it("isDocxPath", () => {
    expect(isDocxPath("a.docx")).toBe(true);
    expect(isDocxPath("a.DOC")).toBe(true);
    expect(isDocxPath("a.md")).toBe(false);
  });
  it("native (.fxd) vs legacy (.fpd) flux documents", () => {
    expect(isNativeFluxDocumentPath("x.fxd")).toBe(true);
    expect(isNativeFluxDocumentPath("x.fpd")).toBe(false);
    expect(isLegacyFluxDocumentPath("x.fpd")).toBe(true);
    expect(isAnyFluxDocumentPath("x.fxd")).toBe(true);
    expect(isAnyFluxDocumentPath("x.fpd")).toBe(true);
    expect(isAnyFluxDocumentPath("x.md")).toBe(false);
  });
});

describe("filenameFromPath", () => {
  it("handles windows and unix separators", () => {
    expect(filenameFromPath("C:\\\\docs\\\\me\\\\notes.md")).toBe("notes.md");
    expect(filenameFromPath("/home/me/notes.md")).toBe("notes.md");
    expect(filenameFromPath("bare.md")).toBe("bare.md");
  });
});
