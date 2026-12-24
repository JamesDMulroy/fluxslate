import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const help = readFileSync(resolve(__dirname, "../components/Help.tsx"), "utf8");

describe("Help content matches 0.3.0", () => {
  it("lists the working shortcuts", () => {
    for (const label of ["Ctrl+S", "Ctrl+P", "Ctrl+Shift+F", "Ctrl+Shift+M", "Ctrl+Shift+E", "F11", "F1"]) {
      expect(help).toContain(label);
    }
  });

  it("does not mention unreachable shortcuts or features", () => {
    for (const claim of [
      "Ctrl+N\"", "Ctrl+Shift+N", "Ctrl+O", "Ctrl+Shift+S", "Ctrl+Shift+T", "Ctrl+,",
      "Print", "Settings", "Split Preview", "Database", "Wiki", "template",
    ]) {
      expect(help).not.toContain(claim);
    }
  });

  it("explains how updates work", () => {
    expect(help).toContain("never checks for updates");
    expect(help).toContain("jamesmulroy.com/git/");
  });
});
