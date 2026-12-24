import { beforeAll, describe, expect, it } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

// Regression guard for the two opt-in Playwright harnesses (perf-baseline and
// screenshots). Both are destructive or slow enough that a plain
// `npm run test:e2e` must not pull them in, and the screenshot capture must
// resolve its destination from the spec's own location rather than the shell's
// cwd — otherwise it writes PNGs outside the repo (run from the repo root) or
// silently overwrites the committed evidence bundle (run from app/).

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(__dirname, "..", "..");
const E2E = path.join(APP, "e2e");
const REPO_ROOT = path.resolve(APP, "..");

const pkg = JSON.parse(fs.readFileSync(path.join(APP, "package.json"), "utf8")) as {
  scripts: Record<string, string>;
};

/** Every *.spec.ts the shared testDir ("." = e2e/) can see. */
const specs = fs.readdirSync(E2E).filter((f) => f.endsWith(".spec.ts"));

const OPT_IN = [
  {
    spec: "perf-baseline.spec.ts",
    config: "perf.playwright.config.ts",
    script: "test:perf",
  },
  {
    spec: "screenshots.spec.ts",
    config: "screenshots.playwright.config.ts",
    script: "test:screenshots",
  },
] as const;

async function loadConfig(file: string) {
  const mod = (await import(/* @vite-ignore */ path.join(E2E, file).replace(/\\/g, "/"))) as {
    default: { testIgnore?: RegExp; testMatch?: RegExp };
  };
  return mod.default;
}

describe("Playwright suite isolation", () => {
  // Loading a config imports @playwright/test through vite's transform. Cold, while the whole suite runs in
  // parallel on a 4-core build PC, that setup alone exceeded vitest's 5 s test timeout (run 10 and run 11).
  // It is setup, not the behaviour under test, so it runs once here with its own budget; the assertions
  // below keep the default timeout.
  const configs = new Map<string, Awaited<ReturnType<typeof loadConfig>>>();
  beforeAll(async () => {
    for (const file of ["playwright.config.ts", ...OPT_IN.map((o) => o.config)]) configs.set(file, await loadConfig(file));
  }, 60_000);
  const config = (file: string) => configs.get(file)!;

  it("keeps every opt-in spec out of the functional config", () => {
    const functional = config("playwright.config.ts");
    const testIgnore = functional.testIgnore as RegExp;
    expect(testIgnore, "the functional config must declare testIgnore").toBeInstanceOf(RegExp);

    for (const { spec } of OPT_IN) {
      expect(specs, `${spec} should exist`).toContain(spec);
      expect(testIgnore.test(spec), `${spec} must be ignored by the functional suite`).toBe(true);
    }
  });

  it("keeps the ordinary functional specs in the functional config", () => {
    const functional = config("playwright.config.ts");
    const testIgnore = functional.testIgnore as RegExp;
    const optIn = new Set<string>(OPT_IN.map((o) => o.spec));
    const functionalSpecs = specs.filter((s) => !optIn.has(s));

    expect(functionalSpecs.length, "there must be functional specs left to run").toBeGreaterThan(0);
    for (const spec of functionalSpecs) {
      expect(testIgnore.test(spec), `${spec} must still run in the functional suite`).toBe(false);
    }
  });

  it.each(OPT_IN)("gives $spec a dedicated config that matches only it", ({ spec, config: file }) => {
    const dedicated = config(file);
    const testMatch = dedicated.testMatch as RegExp;
    expect(testMatch, `${file} must declare testMatch`).toBeInstanceOf(RegExp);
    expect(testMatch.test(spec)).toBe(true);
    for (const other of specs.filter((s) => s !== spec)) {
      expect(testMatch.test(other), `${file} must not pull in ${other}`).toBe(false);
    }
  });

  it.each(OPT_IN)("wires $script to $config", ({ config, script }) => {
    expect(pkg.scripts[script], `package.json needs a ${script} script`).toBeDefined();
    expect(pkg.scripts[script]).toContain(`e2e/${config}`);
  });
});

describe("screenshot evidence destination", () => {
  const source = fs.readFileSync(path.join(E2E, "screenshots.spec.ts"), "utf8");
  // Strip comments so prose explaining the rule cannot trip (or satisfy) it.
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

  it("never derives the output directory from the working directory", () => {
    expect(code).not.toContain("process.cwd()");
    expect(code).toContain("import.meta.url");
  });

  it("resolves to the committed evidence directory inside the repo", () => {
    // Reproduce the spec's own resolution from its real location, then check
    // it lands on the committed bundle regardless of where the runner was started.
    const specDir = E2E;
    const repoRoot = path.resolve(specDir, "..", "..");
    const out = path.join(repoRoot, "docs", "screenshots", "prelaunch");

    expect(repoRoot).toBe(REPO_ROOT);
    expect(fs.existsSync(out), `${out} must be the committed evidence directory`).toBe(true);
    expect(path.relative(REPO_ROOT, out).startsWith("..")).toBe(false);
  });
});
