import { describe, it, expect } from "vitest";
import { normalizeHydratedSettings } from "./settingsHydration";
import { DEFAULT_SETTINGS } from "../types";

describe("locale normalization", () => {
  it("Test 1 — empty locale is backfilled to systemLocale", () => {
    const input = { ...DEFAULT_SETTINGS, locale: "" };
    const systemLocale = "fr-FR";
    const result = normalizeHydratedSettings(input, systemLocale);
    expect(result.locale).toBe("fr-FR");
  });

  it("Test 2 — non-empty locale is preserved", () => {
    const input = { ...DEFAULT_SETTINGS, locale: "de-DE" };
    const systemLocale = "fr-FR";
    const result = normalizeHydratedSettings(input, systemLocale);
    expect(result.locale).toBe("de-DE");
  });
});

describe("spellCheckLanguage fallback chain", () => {
  it("Test 3 — spellCheckLanguage falls back to persisted locale (not systemLocale)", () => {
    const input = { ...DEFAULT_SETTINGS, locale: "de-DE", spellCheckLanguage: "" };
    const systemLocale = "fr-FR";
    const result = normalizeHydratedSettings(input, systemLocale);
    expect(result.spellCheckLanguage).toBe("de-DE");
  });

  it("Test 4 — spellCheckLanguage falls back to en-US when locale also empty", () => {
    const input = { ...DEFAULT_SETTINGS, locale: "", spellCheckLanguage: "" };
    const systemLocale = "fr-FR";
    const result = normalizeHydratedSettings(input, systemLocale);
    expect(result.spellCheckLanguage).toBe("en-US");
  });
});

describe("grammarCheckLanguage fallback chain", () => {
  it("Test 5 — grammarCheckLanguage falls back to persisted locale", () => {
    const input = { ...DEFAULT_SETTINGS, locale: "de-DE", grammarCheckLanguage: "" };
    const systemLocale = "fr-FR";
    const result = normalizeHydratedSettings(input, systemLocale);
    expect(result.grammarCheckLanguage).toBe("de-DE");
  });

  it("Test 6 — grammarCheckLanguage falls back to en-US when locale also empty", () => {
    const input = { ...DEFAULT_SETTINGS, locale: "", grammarCheckLanguage: "" };
    const systemLocale = "fr-FR";
    const result = normalizeHydratedSettings(input, systemLocale);
    expect(result.grammarCheckLanguage).toBe("en-US");
  });
});

describe("installedDictionaries guarantee", () => {
  it("Test 7 — empty installedDictionaries is replaced with [en-US]", () => {
    const input = { ...DEFAULT_SETTINGS, installedDictionaries: [] };
    const systemLocale = "fr-FR";
    const result = normalizeHydratedSettings(input, systemLocale);
    expect(result.installedDictionaries).toEqual(["en-US"]);
  });

  it("Test 8 — non-empty installedDictionaries is preserved", () => {
    const input = { ...DEFAULT_SETTINGS, installedDictionaries: ["fr-FR", "de-DE"] };
    const systemLocale = "fr-FR";
    const result = normalizeHydratedSettings(input, systemLocale);
    expect(result.installedDictionaries).toEqual(["fr-FR", "de-DE"]);
  });
});

describe("field passthrough", () => {
  it("Test 9 — unrelated fields pass through unchanged", () => {
    const input = { ...DEFAULT_SETTINGS, fontSize: 24 };
    const systemLocale = "fr-FR";
    const result = normalizeHydratedSettings(input, systemLocale);
    expect(result.fontSize).toBe(24);
  });
});

describe("precedence trap", () => {
  it("Test 10 — spellCheckLanguage never uses systemLocale", () => {
    const input = { ...DEFAULT_SETTINGS, locale: "", spellCheckLanguage: "" };
    const systemLocale = "fr-FR";
    const result = normalizeHydratedSettings(input, systemLocale);
    expect(result.spellCheckLanguage).toBe("en-US");
  });
});
