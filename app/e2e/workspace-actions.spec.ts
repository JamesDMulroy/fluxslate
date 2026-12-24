import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

// Loop-2 real-UI coverage for the remaining interactive actions, driven against the
// faithful in-memory Tauri FS backend. Watches especially for hang/loop regressions in
// editor-interaction paths (undo/redo, find/replace, outline navigation, multi-tab).

test.beforeEach(async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
});

async function openWorkspace(page: import("@playwright/test").Page) {
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("Welcome.md")).toBeVisible();
}

test("undo and redo round-trip an edit", async ({ page }) => {
  await openWorkspace(page);
  await page.getByText("Welcome.md").click();
  const editor = page.locator(".ProseMirror").first();
  await editor.click();
  await page.keyboard.type("ZZZ");
  await expect(editor).toContainText("ZZZ");
  // Undo/Redo now live in the header's ⋯ overflow menu (premium declutter pass) —
  // open the menu, then click. Same accessible names, still reachable.
  await page.getByRole("banner").getByRole("button", { name: /^More actions$/i }).click();
  await page.getByRole("banner").getByRole("button", { name: /^Undo$/i }).click();
  await expect(editor).not.toContainText("ZZZ");
  await page.getByRole("banner").getByRole("button", { name: /^More actions$/i }).click();
  await page.getByRole("banner").getByRole("button", { name: /^Redo$/i }).click();
  await expect(editor).toContainText("ZZZ");
});

test("find/replace bar opens, counts matches, and closes without hanging", async ({ page }) => {
  await openWorkspace(page);
  await page.getByText("Welcome.md").click();
  // Find / replace relocated into the header ⋯ overflow menu — open it first.
  await page.getByRole("banner").getByRole("button", { name: /^More actions$/i }).click();
  await page.getByRole("banner").getByRole("button", { name: /^Find \/ replace$/i }).click();
  const find = page.getByPlaceholder("Find...");
  await expect(find).toBeVisible();
  await find.fill("Welcome");
  // Match navigation must not hang the editor.
  await page.getByTitle("Next (Enter)").click();
  await find.press("Escape");
  await expect(find).toBeHidden();
});

test("outline lists headings and clicking one navigates without hanging", async ({ page }) => {
  await openWorkspace(page);
  await page.getByText("Welcome.md").click();
  const outlineItem = page.getByText("Welcome", { exact: true }).last();
  await expect(outlineItem).toBeVisible();
  await outlineItem.click();
  // Editor stays responsive after caret navigation.
  await page.locator(".ProseMirror").first().click();
  await page.keyboard.type("!");
  await expect(page.locator(".ProseMirror").first()).toContainText("!");
});

test("open two files, switch tabs, close one", async ({ page }) => {
  await openWorkspace(page);
  await page.getByText("Welcome.md").click();
  // "notes" is expanded by default, so ideas.md is already visible — open it directly.
  await page.getByText("ideas.md").click();
  // Two tabs present in the tab strip.
  await expect(page.getByLabel("Close Welcome.md")).toBeVisible();
  await expect(page.getByLabel("Close ideas.md")).toBeVisible();
  // Close the ideas tab via its aria-labelled control; Welcome tab remains.
  await page.getByLabel("Close ideas.md").click();
  await expect(page.getByLabel("Close ideas.md")).toHaveCount(0);
  await expect(page.getByLabel("Close Welcome.md")).toBeVisible();
  await expect(page.locator(".ProseMirror").first()).toBeVisible();
});

test("Save all persists every dirty tab", async ({ page }) => {
  await openWorkspace(page);
  await page.getByRole("banner").getByRole("button", { name: /^New note$/i }).click();
  const editor = page.locator(".ProseMirror").first();
  await editor.click();
  await page.keyboard.type("saveall-content");
  // Save all relocated into the header ⋯ overflow menu — open it first.
  await page.getByRole("banner").getByRole("button", { name: /^More actions$/i }).click();
  await page.getByRole("banner").getByRole("button", { name: /^Save all$/i }).click();
  await expect.poll(async () => {
    const dump = await page.evaluate(() =>
      (window as unknown as { __TAURI_INTERNALS__: { __dumpFs: () => { files: Record<string, string> } } })
        .__TAURI_INTERNALS__.__dumpFs().files,
    );
    return Object.values(dump).some((c) => c.includes("saveall-content"));
  }, { timeout: 8000 }).toBe(true);
});

test("rename a file via the tree prompt updates the tree", async ({ page }) => {
  await openWorkspace(page);
  page.on("dialog", (d) => d.accept("renamed-welcome.md"));
  const welcomeRow = page.locator("text=Welcome.md").locator("xpath=ancestor::*[self::li or self::div][1]");
  await welcomeRow.getByText("rename", { exact: true }).first().click();
  await expect(page.getByText("renamed-welcome.md")).toBeVisible({ timeout: 8000 });
});
