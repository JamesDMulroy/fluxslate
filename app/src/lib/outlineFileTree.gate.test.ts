import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { clampOutlineLevel } from "../components/Outline";

describe("outline and file tree gate", () => {
  it("3063: outline indentation clamps heading level to 1-6", () => {
    expect(clampOutlineLevel(0)).toBe(1);
    expect(clampOutlineLevel(-3)).toBe(1);
    expect(clampOutlineLevel(1)).toBe(1);
    expect(clampOutlineLevel(6)).toBe(6);
    expect(clampOutlineLevel(99)).toBe(6);
    expect(clampOutlineLevel(Number.NaN)).toBe(1);
    expect(clampOutlineLevel(2.7)).toBe(2);
  });

  it("3049: FileTree.tsx has no mojibake punctuation", () => {
    const src = readFileSync(resolve(__dirname, "../components/FileTree.tsx"), "utf8");
    expect(src).not.toMatch(/â€|Ã|Â/);
    expect(src).toContain("No folder open");
  });
});
