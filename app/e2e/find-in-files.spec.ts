import { test, expect, type Page } from "@playwright/test";
import { installTauriFs, type FsSeed } from "./fixtures/tauri-fs";

// Real-UI coverage for FIND IN FILES / cross-tab search (App.tsx Ctrl+Shift+F +
// the header FileSearch button + FindInFilesPanel + workspaceSlice.findInFilesOpen).
// Drives the genuine App shell against the faithful in-memory Tauri FS backend:
// the panel indexes every workspace file through the confined fs_read_file
// command, groups matches by file with line + snippet, and clicking a result
// opens that file and selects the match.

// Two code files share a marker (so the jump lands byte-exactly in the editor);
// a third markdown file has none, proving grouping excludes empty files.
const searchSeed: FsSeed = {
  root: "/workspace",
  files: {
    "/workspace/alpha.ts": "const label = 'FLUXMARK';\nfunction go() { return 'FLUXMARK'; }\n",
    "/workspace/beta.ts": "// note about FLUXMARK usage\nexport const FLUXMARK_ID = 42;\n",
    "/workspace/gamma.md": "# Gamma\n\nNothing relevant here.\n",
  },
};

test.beforeEach(async ({ page }) => {
  await installTauriFs(page, searchSeed);
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
});

async function openWorkspace(page: Page) {
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("alpha.ts")).toBeVisible();
}

test("Ctrl+Shift+F opens the find-in-files panel", async ({ page }) => {
  await openWorkspace(page);
  await expect(page.getByTestId("find-in-files")).toHaveCount(0);
  await page.keyboard.press("Control+Shift+F");
  await expect(page.getByTestId("find-in-files")).toBeVisible();
  await expect(page.getByTestId("find-in-files-input")).toBeFocused();
  // Escape closes it (does not leak to focus mode / other overlays).
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("find-in-files")).toHaveCount(0);
});

test("finds a seeded string across two files, grouped with line + snippet", async ({ page }) => {
  await openWorkspace(page);
  await page.getByTestId("find-in-files-open").click();
  await expect(page.getByTestId("find-in-files")).toBeVisible();

  await page.getByTestId("find-in-files-input").fill("FLUXMARK");

  // 4 total matches (2 per code file), grouped into 2 files; gamma.md excluded.
  await expect(page.getByTestId("find-in-files-summary")).toHaveText(/4 matches in 2 files/);
  await expect(page.getByTestId("find-in-files-result")).toHaveCount(4);
  await expect(page.getByText("alpha.ts").last()).toBeVisible();
  await expect(page.getByText("beta.ts").last()).toBeVisible();
});

test("case-sensitive toggle narrows the matches", async ({ page }) => {
  await openWorkspace(page);
  await page.getByTestId("find-in-files-open").click();
  await page.getByTestId("find-in-files-input").fill("fluxmark");
  // Case-insensitive: still 4 matches.
  await expect(page.getByTestId("find-in-files-summary")).toHaveText(/4 matches in 2 files/);
  // Turn on case sensitivity — lowercase "fluxmark" now matches nothing.
  await page.getByTestId("find-in-files-case").click();
  await expect(page.getByTestId("find-in-files-summary")).toHaveText(/No matches/);
});

test("an oversized file is skipped without being fully read", async ({ page }) => {
  // A >512KB file (over MAX_SEARCH_BYTES) plus a small file both contain the
  // marker. The backend stats size first and returns null for the big one, so it
  // never enters the corpus — only the small file matches.
  const big = "BIGMARK " + "x".repeat(600 * 1024); // ~600KB > 512KB cap
  const oversizeSeed: FsSeed = {
    root: "/workspace",
    files: {
      "/workspace/small.ts": "const s = 'BIGMARK';\n",
      "/workspace/huge.log": big,
    },
  };
  await installTauriFs(page, oversizeSeed);

  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("small.ts")).toBeVisible();

  await page.getByTestId("find-in-files-open").click();
  await page.getByTestId("find-in-files-input").fill("BIGMARK");

  // Only the small file matches; the oversized huge.log is skipped entirely.
  await expect(page.getByTestId("find-in-files-summary")).toHaveText(/1 match in 1 file/);
  await expect(page.getByTestId("find-in-files-result")).toHaveCount(1);
  await expect(page.getByTestId("find-in-files-result").first())
    .toHaveAttribute("data-fif-path", "/workspace/small.ts");
});

test("clicking a result opens the file and jumps to (selects) the match", async ({ page }) => {
  await openWorkspace(page);
  // No editor open yet.
  await expect(page.locator(".ProseMirror")).toHaveCount(0);

  await page.getByTestId("find-in-files-open").click();
  await page.getByTestId("find-in-files-input").fill("FLUXMARK");
  await expect(page.getByTestId("find-in-files-result")).toHaveCount(4);

  // Click the first result (alpha.ts, line 1).
  const first = page.getByTestId("find-in-files-result").first();
  await expect(first).toHaveAttribute("data-fif-path", "/workspace/alpha.ts");
  await first.click();

  // The panel closes and alpha.ts opens in the (code) editor.
  await expect(page.getByTestId("find-in-files")).toHaveCount(0);
  const editor = page.locator(".ProseMirror").first();
  await expect(editor).toBeVisible();
  await expect(editor).toContainText("FLUXMARK");

  // The jump SELECTS the matched text — the DOM selection equals the marker.
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe("FLUXMARK");
});
