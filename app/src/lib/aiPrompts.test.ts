import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AI_ACTIONS, buildPrompt } from "./aiPrompts";

describe("aiPrompts", () => {
  it("builds a prompt for every listed action", () => {
    for (const action of AI_ACTIONS) {
      expect(buildPrompt(action.id, "some text")).toContain("some text");
    }
  });

  it("keeps no provider key and makes no network request", () => {
    const source = readFileSync(new URL("./aiPrompts.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/localStorage|apiKey|fetch\(/);
  });
});
