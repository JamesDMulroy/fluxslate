import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const src = readFileSync(resolve(__dirname, "../components/StatusBar.tsx"), "utf8");

describe("FLD3 status bar language control removed", () => {
  it("has no language select and no setLanguage call", () => {
    expect(src).not.toMatch(/<select/);
    expect(src).not.toMatch(/setLanguage/);
  });

  it("labels a legacy python tab without throwing", async () => {
    const mod = await import("../components/StatusBar");
    expect(typeof mod.languageLabel).toBe("function");
    expect(mod.languageLabel({ language: "python" } as never)).toBe("Python");
    expect(() => mod.languageLabel({ language: "zzz" } as never)).not.toThrow();
    expect(mod.languageLabel({ language: "zzz" } as never)).toBe("zzz");
  }, 60000);
});
