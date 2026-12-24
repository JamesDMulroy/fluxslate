import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const globals = readFileSync(path.join(__dirname, "globals.css"), "utf8");
const identity = readFileSync(path.join(__dirname, "identity.css"), "utf8");

describe("text selection", () => {
  it("keeps the chrome unselectable but lets people copy content", () => {
    const rule = globals.match(/input,\s*textarea,[^{]*\{\s*user-select: text;\s*\}/);
    expect(rule).not.toBeNull();
    for (const selector of ['[role="dialog"]', '[role="alert"]', '[role="status"]', "pre", "code", ".selectable"]) {
      expect(rule![0]).toContain(selector);
    }
  });

  it("puts the selectable rule after the app-wide user-select: none", () => {
    expect(globals.indexOf("user-select: text;\n}".replace("\n", globals.includes("\r\n") ? "\r\n" : "\n")))
      .toBeGreaterThan(globals.indexOf("user-select: none;"));
  });
});

describe("identity button radius", () => {
  it("has zero specificity so it cannot flatten pill or round buttons", () => {
    expect(identity).toContain(':where(button, .btn, [role="button"]) {');
    expect(identity).not.toMatch(/^button, \.btn/m);
  });
});
