import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

test.beforeEach(async ({ page }) => {
  await page.context().route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.protocol === "data:" || url.protocol === "blob:") {
      await route.continue();
    } else {
      await route.abort();
    }
  });
  await installTauriFs(page, defaultSeed);
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("Welcome.md")).toBeVisible();
  await page.locator('.fs-tree-name', { hasText: 'Welcome.md' }).click();
  await page.getByRole("group", { name: "Layout mode" }).getByRole("button", { name: "Document" }).click();
});

test("Bullet List creates list items and toggles the list off", async ({ page }) => {
  await page.locator('.fs-tree-name', { hasText: 'Welcome.md' }).click();
  const seededParagraph = page.locator(".ProseMirror p").filter({ hasText: "This is a seeded note" }).first();
  await seededParagraph.click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.getByTitle("Bullet List").click();
  await page.keyboard.type("bullet proof");
  await page.keyboard.press("Enter");
  await page.keyboard.type("second bullet");

  const list = page.locator("ul");
  await expect(list).toHaveCount(1);
  await expect(list.locator("li")).toHaveCount(2);
  await expect(list.locator("li").first()).toHaveText("bullet proof");
  // The toggle lifts only the selected items, so select both before turning the list off.
  await page.keyboard.press("Shift+ArrowUp");
  await page.keyboard.press("Shift+Home");
  await page.getByTitle("Bullet List").click();
  await expect(page.locator("ul")).toHaveCount(0);
  await expect(page.getByText("bullet proof", { exact: true })).toHaveCount(1);
  await expect(page.getByText("second bullet", { exact: true })).toHaveCount(1);
});

test("Numbered List creates an ordered list", async ({ page }) => {
  await page.locator('.fs-tree-name', { hasText: 'Welcome.md' }).click();
  const seededParagraph = page.locator(".ProseMirror p").filter({ hasText: "This is a seeded note" }).first();
  await seededParagraph.click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.getByTitle("Numbered List").click();
  await page.keyboard.type("numbered proof");

  await expect(page.locator("ol")).toHaveCount(1);
  await expect(page.locator("ol").locator("li")).toHaveText("numbered proof");
});
