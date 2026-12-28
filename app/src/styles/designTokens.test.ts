import { describe, expect, it } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";
import tailwind from "tailwindcss";
import tailwindConfig from "../../tailwind.config.js";

// Regression guard for the "token used in a component but absent from
// tailwind.config.js" class of defect: the class name looks right, the CSS
// variable exists, and Tailwind silently emits nothing — so the rule is dead
// with no build error.
//
// Also pins the WCAG AA contrast of the accent pairs that render text on an
// accent fill, for every theme globals.css actually defines (D6).

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(__dirname, "..");
const GLOBALS = path.join(__dirname, "globals.css");

// A Windows checkout may store the file with CRLF line endings; compare on LF.
const css = fs.readFileSync(GLOBALS, "utf8").replace(/\r\n/g, "\n");

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(full);
    return /\.(tsx?|jsx?)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [full] : [];
  });
}

/** Every `<utility>-fp-<token>` class name referenced anywhere in src/. */
function referencedFpUtilities(): string[] {
  const found = new Set<string>();
  const re = /\b(?:hover:|focus:|focus-visible:|active:|group-hover:|disabled:)*(?:bg|text|border|ring|fill|stroke|from|via|to|decoration|outline|caret|divide|accent|shadow)-fp-[a-z-]+\b/g;
  for (const file of sourceFiles(SRC)) {
    for (const m of fs.readFileSync(file, "utf8").matchAll(re)) found.add(m[0]);
  }
  return [...found].sort();
}

/** The `--fp-*` custom properties each theme block in globals.css defines. */
function themeVariables(selector: string): Map<string, string> {
  const start = css.indexOf(selector);
  expect(start, `globals.css must define a ${selector} block`).toBeGreaterThan(-1);
  const open = css.indexOf("{", start);
  const close = css.indexOf("}", open);
  const vars = new Map<string, string>();
  for (const m of css.slice(open, close).matchAll(/(--fp-[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    vars.set(m[1], m[2].trim());
  }
  return vars;
}

const DARK = themeVariables(':root,\n[data-theme="dark"]');
const LIGHT = themeVariables('[data-theme="light"]');

// ── WCAG relative luminance / contrast (sRGB, WCAG 2.x) ────────────────────
function channel(v: number): number {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(fg: string, bg: string): number {
  const [a, b] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

describe("Tailwind fp.* color tokens", () => {
  it("defines every fp color token as a --fp-* variable in both themes", () => {
    const tokens = tailwindConfig.theme.extend.colors.fp as Record<string, string>;
    const missing: string[] = [];
    for (const [name, value] of Object.entries(tokens)) {
      const varName = value.replace(/^var\(|\)$/g, "").trim();
      expect(varName, `fp.${name} must map to a CSS variable`).toBe(`--fp-${name}`);
      if (!DARK.has(varName)) missing.push(`dark ${varName}`);
      if (!LIGHT.has(varName)) missing.push(`light ${varName}`);
    }
    expect(missing, `tokens with no value in a defined theme: ${missing.join(", ")}`).toEqual([]);
  });

  it("emits real CSS for every fp utility class used in src/", async () => {
    const used = referencedFpUtilities();
    expect(used.length, "the regex should find fp utilities in src/").toBeGreaterThan(10);

    const result = await postcss([
      tailwind({
        ...tailwindConfig,
        content: [{ raw: used.join(" "), extension: "html" }],
      }),
    ]).process("@tailwind utilities;", { from: undefined });

    // Tailwind escapes `:` and `/` in generated selectors.
    const dead = used.filter((cls) => !result.css.includes(`.${cls.replace(/[:/\\]/g, "\\$&")}`));
    expect(dead, `these classes are used in src/ but emit no CSS: ${dead.join(", ")}`).toEqual([]);
  });

  it("keeps bg-fp-accent-strong live (it is the hover fill on accent buttons)", async () => {
    const result = await postcss([
      tailwind({
        ...tailwindConfig,
        content: [{ raw: "bg-fp-accent-strong hover:bg-fp-accent-strong", extension: "html" }],
      }),
    ]).process("@tailwind utilities;", { from: undefined });
    expect(result.css).toContain(".bg-fp-accent-strong");
    expect(result.css).toContain(".hover\\:bg-fp-accent-strong");
  });
});

describe("accent-on-accent contrast (WCAG AA, 4.5:1)", () => {
  // The find-in-files match highlight renders --fp-bg text on a solid accent
  // fill. --fp-accent-hover is lifted for dark surfaces and only reaches
  // 3.8:1 on the light theme, so the base accent is the correct pairing.
  it.each([
    ["dark", DARK],
    ["light", LIGHT],
  ])("mark: --fp-bg on --fp-accent passes AA in the %s theme", (_theme, vars) => {
    const ratio = contrast(vars.get("--fp-bg")!, vars.get("--fp-accent")!);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  it("resolves the shipped find-in-files <mark> classes to an AA pair in both themes", () => {
    const panel = fs.readFileSync(
      path.join(SRC, "components", "FindInFilesPanel.tsx"),
      "utf8",
    );
    const tag = panel.match(/<mark className="([^"]+)"/);
    expect(tag, "FindInFilesPanel must render a <mark> with a static className").not.toBeNull();

    const classes = tag![1].split(/\s+/);
    const bgToken = classes.find((c) => c.startsWith("bg-fp-"))?.slice("bg-".length);
    const fgToken = classes.find((c) => c.startsWith("text-fp-"))?.slice("text-".length);
    expect(bgToken, "the mark needs an fp background token").toBeDefined();
    expect(fgToken, "the mark needs an fp text token").toBeDefined();

    // Resolve token -> tailwind config -> CSS variable -> per-theme value.
    const tokens = tailwindConfig.theme.extend.colors.fp as Record<string, string>;
    const varOf = (token: string) => {
      const value = tokens[token.replace(/^fp-/, "")];
      expect(value, `${token} must exist in tailwind.config.js`).toBeDefined();
      return value.replace(/^var\(|\)$/g, "").trim();
    };

    for (const [theme, vars] of [
      ["dark", DARK],
      ["light", LIGHT],
    ] as const) {
      const fg = vars.get(varOf(fgToken!))!;
      const bg = vars.get(varOf(bgToken!))!;
      const ratio = contrast(fg, bg);
      expect(
        ratio,
        `${theme}: ${fgToken} (${fg}) on ${bgToken} (${bg}) is ${ratio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("records why --fp-accent-hover is not used for the mark fill", () => {
    // Documents the regression: this pair is the pre-fix code and fails light AA.
    expect(contrast(LIGHT.get("--fp-bg")!, LIGHT.get("--fp-accent-hover")!)).toBeLessThan(4.5);
    expect(contrast(DARK.get("--fp-bg")!, DARK.get("--fp-accent-hover")!)).toBeGreaterThanOrEqual(4.5);
  });
});
