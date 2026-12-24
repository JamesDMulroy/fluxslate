import { test, type Browser, type Page } from "@playwright/test";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
import { installTauriFs, type FsSeed } from "./fixtures/tauri-fs";
// Summary statistics live in perf-stats.ts so the reporting rules (notably: no
// "p95" is published at a sample size where it would just be the maximum) are
// unit-tested without running this 300s benchmark.
import { stats } from "./perf-stats";

// Launch-evidence perf baseline. Measures only
// operations honestly exercisable on this machine without a persistent service:
// welcome-screen startup, workspace-open, editor typing/render, find-in-files
// search over a runtime-generated fixture, and a browser-safe simulated-Tauri
// save/read round trip (see fixtures/tauri-fs.ts — an in-memory IPC backend, not
// real disk I/O). This harness fails on errors (element never appears, IPC throws)
// but asserts no speculative timing thresholds — a noisy one-machine sample is not
// a pass/fail gate.

const ITERATIONS = 7;

// ~200 files, one containing the needle, to exercise find-in-files over a
// meaningful corpus without ever writing a real fixture to disk or git.
function buildSearchSeed(): FsSeed {
  const files: Record<string, string> = {};
  for (let i = 0; i < 200; i++) {
    const lines: string[] = [];
    for (let l = 0; l < 40; l++) lines.push(`line ${l} of file ${i} — lorem ipsum dolor sit amet consectetur`);
    if (i === 137) lines.push("PERFNEEDLE marker for find-in-files benchmark");
    files[`/workspace/perf/file-${i}.md`] = lines.join("\n");
  }
  return { root: "/workspace", files, dirs: ["/workspace/perf"] };
}

const seed: FsSeed = {
  root: "/workspace",
  files: { "/workspace/Welcome.md": "# Welcome\n\nseeded\n" },
};

async function timeIt<T>(fn: () => Promise<T>): Promise<{ result: T; ms: number }> {
  const start = performance.now();
  const result = await fn();
  return { result, ms: performance.now() - start };
}

async function freshPage(browser: Browser): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  return { page, close: () => context.close() };
}

test("captures perf baseline across startup, open, typing, search, and save", async ({ browser }) => {
  const startupMs: number[] = [];
  const openMs: number[] = [];
  const typeMs: number[] = [];
  const searchMs: number[] = [];
  const saveMs: number[] = [];

  // 1. Startup: navigate to a clean welcome milestone (.fs-headline stable/visible).
  for (let i = 0; i < ITERATIONS; i++) {
    const { page, close } = await freshPage(browser);
    const { ms } = await timeIt(async () => {
      await page.goto("/");
      await page.locator(".fs-headline").waitFor({ state: "visible" });
    });
    startupMs.push(ms);
    await close();
  }

  // 2. Workspace open: dismiss welcome, open a seeded folder, wait for the tree.
  for (let i = 0; i < ITERATIONS; i++) {
    const { page, close } = await freshPage(browser);
    await installTauriFs(page, seed);
    await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
    await page.goto("/?started");
    const { ms } = await timeIt(async () => {
      await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
      await page.getByText("Welcome.md").waitFor({ state: "visible" });
    });
    openMs.push(ms);
    await close();
  }

  // 3. Editor typing/render: open a fresh note, type a representative paragraph,
  //    measure until the last keystroke's content is reflected in the DOM.
  const typedText =
    "The quick brown fox jumps over the lazy dog. ".repeat(8) +
    "FluxSlate perf baseline paragraph for editor typing and render latency.";
  for (let i = 0; i < ITERATIONS; i++) {
    const { page, close } = await freshPage(browser);
    await installTauriFs(page, seed);
    await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
    await page.goto("/?started");
    await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
    await page.getByText("Welcome.md").waitFor({ state: "visible" });
    await page.getByRole("banner").getByRole("button", { name: /^New note$/i }).click();
    const editor = page.locator(".ProseMirror").first();
    await editor.waitFor({ state: "visible" });
    await editor.click();
    const { ms } = await timeIt(async () => {
      await page.keyboard.type(typedText, { delay: 0 });
      await editor.locator(`text=${typedText.slice(-20)}`).first().waitFor({ state: "visible" }).catch(() => {});
      await page.waitForFunction(
        (needle) => document.querySelector(".ProseMirror")?.textContent?.includes(needle),
        typedText.slice(-30),
      );
    });
    typeMs.push(ms);
    await close();
  }

  // 4. Find-in-files search over a ~200-file runtime-generated fixture (never on disk).
  const searchSeed = buildSearchSeed();
  for (let i = 0; i < ITERATIONS; i++) {
    const { page, close } = await freshPage(browser);
    await installTauriFs(page, searchSeed);
    await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
    await page.goto("/?started");
    await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
    await page.getByText("file-0.md").waitFor({ state: "visible" });
    await page.getByTestId("find-in-files-open").click();
    const { ms } = await timeIt(async () => {
      await page.getByTestId("find-in-files-input").fill("PERFNEEDLE");
      await page.getByTestId("find-in-files-summary").filter({ hasText: /1 match/ }).waitFor({ state: "visible" });
    });
    searchMs.push(ms);
    await close();
  }

  // 5. Save/read round trip through the browser-safe simulated Tauri IPC backend
  //    (fixtures/tauri-fs.ts — in-memory fs_write_file/fs_read_file, NOT real disk I/O
  //    or the installed app's Rust-side Tauri IPC).
  for (let i = 0; i < ITERATIONS; i++) {
    const { page, close } = await freshPage(browser);
    await installTauriFs(page, seed);
    await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
    await page.goto("/?started");
    await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
    await page.getByText("Welcome.md").waitFor({ state: "visible" });
    await page.getByRole("banner").getByRole("button", { name: /^New note$/i }).click();
    const editor = page.locator(".ProseMirror").first();
    await editor.waitFor({ state: "visible" });
    await editor.click();
    await page.keyboard.type("perf-save-roundtrip content", { delay: 0 });
    const { ms } = await timeIt(async () => {
      await page.getByRole("banner").getByRole("button", { name: /^Save$/i }).click();
      await page.waitForFunction(() => {
        const dump = (window as unknown as { __TAURI_INTERNALS__: { __dumpFs: () => { files: Record<string, string> } } })
          .__TAURI_INTERNALS__.__dumpFs().files;
        return Object.entries(dump).some(([p, c]) => /Untitled\.md$/i.test(p) && c.includes("perf-save-roundtrip"));
      });
    });
    saveMs.push(ms);
    await close();
  }

  // Stamped from the run that produced this artifact — never hardcoded, or the
  // evidence silently claims to be older/newer than the numbers beside it.
  const generatedAt = new Date();
  const report = {
    generated_at_utc: generatedAt.toISOString(),
    generated_at_label: generatedAt.toISOString().slice(0, 10),
    machine: {
      platform: os.platform(),
      release: os.release(),
      arch: os.arch(),
      cpu_model: os.cpus()[0]?.model ?? "unknown",
      cpu_count: os.cpus().length,
      total_mem_gb: Math.round((os.totalmem() / 1e9) * 10) / 10,
      node_version: process.version,
    },
    build_mode: "production (vite build + vite preview)",
    runtime_label: "browser (Chromium via Playwright) — NOT an installed Tauri app; no real OS keychain, no real disk IPC",
    metrics: {
      startup_to_welcome_ms: stats(startupMs),
      workspace_open_ms: stats(openMs),
      editor_typing_render_ms: stats(typeMs),
      find_in_files_search_200_files_ms: stats(searchMs),
      save_read_roundtrip_browser_safe_tauri_ms: stats(saveMs),
    },
  };

  const outDir = path.resolve(__dirname, ".artifacts");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "perf-baseline.json"), JSON.stringify(report, null, 2));
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(report, null, 2));
});
