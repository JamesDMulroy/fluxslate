import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { installTauriFs, defaultSeed, type FsSeed } from "./fixtures/tauri-fs";

// Accessibility audit of the real UI (the app advertises WCAG AA/AAA). Gate: zero
// serious/critical violations. Lesser (moderate/minor) findings are reported, not failed.
// State setups below mirror app/e2e/screenshots.spec.ts (same fixtures/user paths) so
// the axe-tested states match the curated screenshot matrix in
// docs/screenshots/prelaunch/.

function seriousOrCritical(results: { violations: Array<{ id: string; impact?: string | null; nodes: unknown[] }> }) {
  return results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
}

async function runAxe(page: import("@playwright/test").Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  const bad = seriousOrCritical(results);
  expect(bad, JSON.stringify(bad.map((v) => ({ id: v.id, impact: v.impact, count: v.nodes.length })), null, 2)).toHaveLength(0);
}

async function onboarded(page: import("@playwright/test").Page) {
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
}

// globals.css defines a full [data-theme="light"] palette (and its own AA override
// block) alongside the default dark one. No shipped control sets the attribute yet,
// so the light palette is unreachable through the UI — but it is live CSS that any
// future theme toggle switches on, and every case above only ever exercised dark.
// Setting the attribute directly after navigation is the only way to give axe the
// light palette today. An init script runs before <html> exists, so setting it
// there silently leaves the page on the dark palette.
async function lightTheme(page: import("@playwright/test").Page) {
  await page.locator("html").evaluate((html) => html.setAttribute("data-theme", "light"));
}

async function openWorkspace(page: import("@playwright/test").Page) {
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("Welcome.md")).toBeVisible();
}

async function openNote(page: import("@playwright/test").Page) {
  await openWorkspace(page);
  await page.getByText("Welcome.md").click();
  await expect(page.locator(".ProseMirror").first()).toBeVisible();
}

const searchSeed: FsSeed = {
  root: "/workspace",
  files: {
    "/workspace/alpha.ts": "const label = 'FLUXMARK';\nfunction go() { return 'FLUXMARK'; }\n",
    "/workspace/beta.ts": "// note about FLUXMARK usage\nexport const FLUXMARK_ID = 42;\n",
    "/workspace/gamma.md": "# Gamma\n\nNothing relevant here.\n",
  },
};

const encodingSeed: FsSeed = {
  root: "/workspace",
  files: { "/workspace/notes/snippet.ts": "const a = 1;\nconst b = 2;\n" },
  byteFiles: {
    "/workspace/notes/legacy.md": [0xff, 0xfe, ...Array.from(Buffer.from("# Legacy\r\n\r\nOld bytes.\r\n", "utf16le"))],
  },
  dirs: ["/workspace/notes"],
};

test("welcome screen has no serious/critical a11y violations", async ({ page }) => {
  test.slow();
  await page.goto("/");
  await page.locator(".fs-headline").waitFor();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const bad = seriousOrCritical(results);
  expect(bad, JSON.stringify(bad.map((v) => ({ id: v.id, impact: v.impact, count: v.nodes.length })), null, 2)).toHaveLength(0);
});

test("workspace shell has no serious/critical a11y violations", async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await onboarded(page);
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await page.getByText("Welcome.md").waitFor();
  await page.getByText("Welcome.md").click();
  await page.locator(".ProseMirror").first().waitFor();
  await runAxe(page);
});

test("empty workspace (no folder open) has no serious/critical a11y violations", async ({ page }) => {
  await onboarded(page);
  await page.goto("/?started");
  await expect(page.getByText(/Notes, documents, markdown, and code/i)).toBeVisible();
  await runAxe(page);
});

test("quick open palette has no serious/critical a11y violations", async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await onboarded(page);
  await openWorkspace(page);
  await page.getByRole("banner").getByRole("button", { name: /^More actions$/i }).click();
  await page.getByRole("banner").getByRole("button", { name: /^Quick open$/i }).click();
  await page.keyboard.type("ideas");
  await expect(page.getByText(/ideas\.md/i).first()).toBeVisible();
  await runAxe(page);
});

test("find-in-files with grouped results has no serious/critical a11y violations", async ({ page }) => {
  await installTauriFs(page, searchSeed);
  await onboarded(page);
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("alpha.ts")).toBeVisible();
  await page.keyboard.press("Control+Shift+F");
  await expect(page.getByTestId("find-in-files")).toBeVisible();
  await page.getByTestId("find-in-files-input").fill("FLUXMARK");
  await expect(page.getByTestId("find-in-files-summary")).toHaveText(/4 matches in 2 files/);
  await runAxe(page);
});

// The affected state for the match-highlight contrast fix: <mark> renders --fp-bg
// text on a solid accent fill, and the light theme's lifted accent only reached
// 3.8:1. Runs the same setup as the case above, on the light palette.
test("find-in-files grouped results are AA on the LIGHT theme", async ({ page }) => {
  await installTauriFs(page, searchSeed);
  await onboarded(page);
  await page.goto("/?started");
  await lightTheme(page);
  // Fail loudly if the attribute did not stick — otherwise this silently re-tests dark.
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("alpha.ts")).toBeVisible();
  await page.keyboard.press("Control+Shift+F");
  await expect(page.getByTestId("find-in-files")).toBeVisible();
  await page.getByTestId("find-in-files-input").fill("FLUXMARK");
  await expect(page.getByTestId("find-in-files-summary")).toHaveText(/4 matches in 2 files/);
  await expect(page.locator('[data-testid="find-in-files"] mark').first()).toBeVisible();
  await runAxe(page);
});

test("find-in-files no-matches empty state has no serious/critical a11y violations", async ({ page }) => {
  await installTauriFs(page, searchSeed);
  await onboarded(page);
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("alpha.ts")).toBeVisible();
  await page.keyboard.press("Control+Shift+F");
  await page.getByTestId("find-in-files-input").fill("zzz-no-such-token-zzz");
  await expect(page.getByTestId("find-in-files-summary")).toHaveText(/No matches/);
  await runAxe(page);
});

test("in-note find/replace bar has no serious/critical a11y violations", async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await onboarded(page);
  await openNote(page);
  await page.getByRole("banner").getByRole("button", { name: /^More actions$/i }).click();
  await page.getByRole("banner").getByRole("button", { name: /^Find \/ replace$/i }).click();
  await expect(page.locator('input[placeholder="Find..."]')).toHaveCount(1);
  await runAxe(page);
});

test("focus mode has no serious/critical a11y violations", async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await onboarded(page);
  await openNote(page);
  await page.keyboard.press("F11");
  await expect(page.locator("[data-focus-mode]")).toHaveAttribute("data-focus-mode", "on");
  await runAxe(page);
});

test("writing-goal popover has no serious/critical a11y violations", async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await onboarded(page);
  await openNote(page);
  await page.getByTestId("writing-goal-trigger").click();
  await expect(page.getByTestId("writing-goal-popover")).toBeVisible();
  await runAxe(page);
});

test("named sessions panel has no serious/critical a11y violations", async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await onboarded(page);
  await openNote(page);
  await page.getByTestId("sessions-open").click();
  await expect(page.getByTestId("sessions-panel")).toBeVisible();
  await runAxe(page);
});

test("macro recorder panel has no serious/critical a11y violations", async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await onboarded(page);
  await openNote(page);
  await page.keyboard.press("Control+Shift+M");
  await expect(page.getByTestId("macro-panel")).toBeVisible();
  await runAxe(page);
});

test("encoding + EOL dropdown open has no serious/critical a11y violations", async ({ page }) => {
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
  await runAxe(page);
});
