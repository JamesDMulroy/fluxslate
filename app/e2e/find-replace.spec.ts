import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

// Regression: the header "Find / replace" button and Ctrl+F must open a working
// find bar on RICH (note/markdown) tabs — not only on code tabs. Before the fix,
// the header button toggled the workspace-store findReplaceOpen state, which only
// the code <Editor> consumed; RichEditor reads appStore.showFindReplace, which was
// toggled exclusively by the unwired legacy Toolbar. So find/replace was a dead
// control on the notepad's primary content type.

test.beforeEach(async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
});

async function openRichNote(page: import("@playwright/test").Page) {
  await page.goto("/?started");
  await page.getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("Welcome.md")).toBeVisible();
  await page.getByText("Welcome.md").click();
  await expect(page.locator(".ProseMirror")).toBeVisible();
}

test("header Find/replace button opens the find bar on a rich tab", async ({ page }) => {
  await openRichNote(page);
  await expect(page.locator('input[placeholder="Find..."]')).toHaveCount(0);
  // Find / replace now lives in the header ⋯ overflow menu (declutter pass).
  await page.getByRole("button", { name: /^More actions$/i }).click();
  await page.getByRole("button", { name: /^Find \/ replace$/i }).click();
  await expect(page.locator('input[placeholder="Find..."]')).toHaveCount(1);
});

test("Ctrl+F opens the find bar on a rich tab", async ({ page }) => {
  await openRichNote(page);
  await page.locator(".ProseMirror").click();
  await page.keyboard.press("Control+f");
  await expect(page.locator('input[placeholder="Find..."]')).toHaveCount(1);
});

test("find counts matches and Replace All rewrites rich content", async ({ page }) => {
  await openRichNote(page);
  // Replace the note body with deterministic content via the editor.
  const editor = page.locator(".ProseMirror").first();
  await editor.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Delete");
  await page.keyboard.type("alpha beta alpha gamma alpha");

  // Find / replace now lives in the header ⋯ overflow menu (declutter pass).
  await page.getByRole("button", { name: /^More actions$/i }).click();
  await page.getByRole("button", { name: /^Find \/ replace$/i }).click();
  const find = page.locator('input[placeholder="Find..."]');
  await find.click();
  await find.type("alpha");
  // match-count badge now reads as prose: "{current} of 3" (find bar redesign).
  await expect(page.locator("text=/^\\d+ of 3$/")).toBeVisible();

  // open replace row (ArrowRightLeft toggle), replace all -> ZZZ
  await page.locator('button:has(svg.fs-icon-arrow-right-left)').first().click();
  const replace = page.locator('input[placeholder="Replace..."]');
  await replace.click();
  await replace.type("ZZZ");
  await page.getByRole("button", { name: "All", exact: true }).click();

  await expect(editor).toContainText("ZZZ beta ZZZ gamma ZZZ");
  await expect(editor).not.toContainText("alpha");
});
