import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { common } from "lowlight";
import { HIGHLIGHT_LANGUAGES } from "./codeLanguages";

describe("code language claims", () => {
  it("exports lowlight common grammars in sorted order", () => {
    expect(HIGHLIGHT_LANGUAGES).toEqual(Object.keys(common).sort());
  });

  it("keeps Help limited to implemented features", () => {
    const help = readFileSync(resolve(__dirname, "../components/Help.tsx"), "utf8");
    expect(help).toContain("HIGHLIGHT_LANGUAGES");
    for (const claim of ["CodeMirror", "17+", "bracket matching", "auto-completion", "Auto-closing", "Smart indentation", "KaTeX math", "Split Preview", "live split previews", "Vim"]) {
      expect(help).not.toContain(claim);
    }
  });
});
