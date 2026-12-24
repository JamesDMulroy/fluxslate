import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../types";
import { settingsFromStored } from "./persistence";

describe("settingsFromStored", () => {
  it("drops removed settings from stored 0.2.1 data", () => {
    const result = settingsFromStored({
      vimEnabled: true,
      codeFolding: false,
      indentGuides: false,
      theme: "light",
    });

    expect(result.theme).toBe("light");
    expect(result).not.toHaveProperty("vimEnabled");
    expect(result).not.toHaveProperty("codeFolding");
    expect(result).not.toHaveProperty("indentGuides");
  });

  it.each([undefined, null, "stored", []])("uses defaults for invalid stored values", (stored) => {
    expect(settingsFromStored(stored)).toEqual(DEFAULT_SETTINGS);
  });

  it("drops unknown keys", () => {
    expect(settingsFromStored({ madeUp: 1 })).toEqual(DEFAULT_SETTINGS);
  });

  it("includes every default setting key", () => {
    const result = settingsFromStored({});
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      expect(result).toHaveProperty(key);
    }
  });
});
