import { test, expect, type Page } from "@playwright/test";
import * as path from "path";
import { fileURLToPath } from "node:url";
import { installTauriFs, defaultSeed, type FsSeed } from "./fixtures/tauri-fs";

// PRELAUNCH SCREENSHOT CAPTURE.
// Archives curated 1440x900 viewport PNGs of stable, reachable UI states into
// docs/screenshots/prelaunch/. Drives the REAL App shell against the
// faithful in-memory Tauri FS backend (fixtures/tauri-fs) with deterministic fake
// local data only — no real user files and no network.
// This capture OVERWRITES the committed evidence bundle, so it is opt-in only:
// it has its own config (e2e/screenshots.playwright.config.ts) and is excluded
// from the ordinary functional suite, exactly like the perf-baseline harness.
// Re-run:  cd app && npm run test:screenshots
// The matrix mapping each PNG -> setup -> coverage lives in
// docs/screenshots/prelaunch/README.md.

// Anchored to this spec's own location, never the runner's working directory:
// the destination is a fixed repo path, so running from the repo root must not
// write PNGs outside the repo (and running from app/ must not depend on being there).
const SPEC_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SPEC_DIR, "..", "..");
const OUT = path.join(REPO_ROOT, "docs", "screenshots", "prelaunch");

// The shared config's Desktop Chrome device descriptor overrides its top-level
// 1440x900 viewport with 1280x720; pin the required capture size explicitly.
test.use({ viewport: { width: 1440, height: 900 } });

async function shot(page: Page, name: string) {
  // Freeze rendering nondeterminism (blinking caret, CSS animations/transitions)
  // so repeated captures of the same state are byte-stable. No pixels are altered
  // beyond hiding the caret/caret blink and pausing animations.
  await page.addStyleTag({
    content: "* { caret-color: transparent !important; animation-play-state: paused !important; transition: none !important; }",
  });
  await page.screenshot({ path: path.join(OUT, `${name}.png`), caret: "hide", animations: "disabled" });
}

async function onboarded(page: Page) {
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
}

async function openWorkspace(page: Page) {
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("Welcome.md")).toBeVisible();
}

async function openNote(page: Page) {
  await openWorkspace(page);
  await page.getByText("Welcome.md").click();
  await expect(page.locator(".ProseMirror").first()).toBeVisible();
}

test("01 welcome / first run", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".fs-headline")).toBeVisible();
  await shot(page, "01-welcome-first-run");
});

test("02 empty workspace (no folder open)", async ({ page }) => {
  await onboarded(page);
  await page.goto("/?started");
  await expect(page.getByText(/Notes, documents, markdown, and code/i)).toBeVisible();
  await shot(page, "02-empty-workspace");
});

test("03 populated editor: file tree + tabs + outline + status bar", async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await onboarded(page);
  await openNote(page);
  await expect(page.locator(".ProseMirror").first()).toContainText("Welcome");
  await shot(page, "03-workspace-populated-editor");
});

test("04 quick open with results", async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await onboarded(page);
  await openWorkspace(page);
  await page.getByRole("banner").getByRole("button", { name: /^More actions$/i }).click();
  await page.getByRole("banner").getByRole("button", { name: /^Quick open$/i }).click();
  await page.keyboard.type("ideas");
  await expect(page.getByText(/ideas\.md/i).first()).toBeVisible();
  await shot(page, "04-quick-open");
});

const searchSeed: FsSeed = {
  root: "/workspace",
  files: {
    "/workspace/alpha.ts": "const label = 'FLUXMARK';\nfunction go() { return 'FLUXMARK'; }\n",
    "/workspace/beta.ts": "// note about FLUXMARK usage\nexport const FLUXMARK_ID = 42;\n",
    "/workspace/gamma.md": "# Gamma\n\nNothing relevant here.\n",
  },
};

test("05 find in files with grouped results", async ({ page }) => {
  await installTauriFs(page, searchSeed);
  await onboarded(page);
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("alpha.ts")).toBeVisible();
  await page.keyboard.press("Control+Shift+F");
  await expect(page.getByTestId("find-in-files")).toBeVisible();
  await page.getByTestId("find-in-files-input").fill("FLUXMARK");
  await expect(page.getByTestId("find-in-files-summary")).toHaveText(/4 matches in 2 files/);
  await shot(page, "05-find-in-files");
});

test("06 find / replace bar in a note", async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await onboarded(page);
  await openNote(page);
  await page.getByRole("banner").getByRole("button", { name: /^More actions$/i }).click();
  await page.getByRole("banner").getByRole("button", { name: /^Find \/ replace$/i }).click();
  await expect(page.locator('input[placeholder="Find..."]')).toHaveCount(1);
  await shot(page, "06-find-replace");
});

test("07 focus mode (distraction-free)", async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await onboarded(page);
  await openNote(page);
  await page.keyboard.press("F11");
  await expect(page.locator("[data-focus-mode]")).toHaveAttribute("data-focus-mode", "on");
  await shot(page, "07-focus-mode");
});

test("08 writing goal popover", async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await onboarded(page);
  await openNote(page);
  await page.getByTestId("writing-goal-trigger").click();
  await expect(page.getByTestId("writing-goal-popover")).toBeVisible();
  await shot(page, "08-writing-goal");
});

test("09 named sessions panel", async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await onboarded(page);
  await openNote(page);
  await page.getByTestId("sessions-open").click();
  await expect(page.getByTestId("sessions-panel")).toBeVisible();
  await shot(page, "09-sessions-panel");
});

test("10 macro recorder panel", async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await onboarded(page);
  await openNote(page);
  await page.keyboard.press("Control+Shift+M");
  await expect(page.getByTestId("macro-panel")).toBeVisible();
  await shot(page, "10-macro-panel");
});

const encodingSeed: FsSeed = {
  root: "/workspace",
  files: { "/workspace/notes/snippet.ts": "const a = 1;\nconst b = 2;\n" },
  byteFiles: {
    "/workspace/notes/legacy.md": [0xff, 0xfe, ...Array.from(Buffer.from("# Legacy\r\n\r\nOld bytes.\r\n", "utf16le"))],
  },
  dirs: ["/workspace/notes"],
};

test("11 encoding + EOL surface (UTF-16 LE file, dropdown open)", async ({ page }) => {
  await installTauriFs(page, encodingSeed);
  await onboarded(page);
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("legacy.md").first()).toBeVisible();
  await page.getByText("legacy.md").first().click();
  const enc = page.getByRole("button", { name: /^Encoding: UTF-16 LE/ });
  await expect(enc).toBeVisible();
  await expect(page.getByRole("button", { name: /^Line endings: CRLF/ })).toBeVisible();
  await enc.click();
  await shot(page, "11-encoding-eol");
});

test("12 About", async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await onboarded(page);
  await openWorkspace(page);
  await page.getByRole("button", { name: /^About FluxSlate$/i }).click();
  await expect(page.getByRole("dialog", { name: /^About FluxSlate$/i })).toBeVisible();
  await shot(page, "12-about");
});

test("14 find in files empty state (no matches)", async ({ page }) => {
  await installTauriFs(page, searchSeed);
  await onboarded(page);
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("alpha.ts")).toBeVisible();
  await page.keyboard.press("Control+Shift+F");
  await page.getByTestId("find-in-files-input").fill("zzz-no-such-token-zzz");
  await expect(page.getByTestId("find-in-files-summary")).toHaveText(/No matches/);
  await shot(page, "14-find-in-files-empty");
});
