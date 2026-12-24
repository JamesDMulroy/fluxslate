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
  await expect(page.locator('.fs-tree-name', { hasText: 'Welcome.md' })).toBeVisible();
  await page.locator('.fs-tree-name', { hasText: 'Welcome.md' }).click();
  await page.getByRole("group", { name: "Layout mode" }).getByRole("button", { name: "Document" }).click();
});

const sectionBreaks = (page: import("@playwright/test").Page) =>
  page.locator('[data-type="section-break"]');

test("Insert Section Break places one break between surrounding text", async ({ page }) => {
  await page.locator('.fs-tree-name', { hasText: 'Welcome.md' }).click();
  await page.locator(".ProseMirror p").filter({ hasText: "This is a seeded note" }).first().click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" text before");
  await page.getByTitle("Insert Section Break (Page Break)").click();
  await page.keyboard.type("text after");

  const breaks = sectionBreaks(page);
  await expect(breaks).toHaveCount(1);
  await expect.poll(() => breaks.evaluate((el) => ({
    before: el.previousElementSibling?.textContent ?? "",
    after: el.nextElementSibling?.textContent ?? "",
  }))).toEqual({ before: expect.stringContaining("text before"), after: expect.stringContaining("text after") });
});

test("Insert Section Break twice and undo the last insertion", async ({ page }) => {
  await page.locator('.fs-tree-name', { hasText: 'Welcome.md' }).click();
  await page.locator(".ProseMirror p").filter({ hasText: "This is a seeded note" }).first().click();
  await page.keyboard.press("Control+End");
  await page.getByTitle("Insert Section Break (Page Break)").click();
  // The editor groups edits made within 500 ms into one undo step; a person pauses between clicks.
  await page.waitForTimeout(700);
  await page.getByTitle("Insert Section Break (Page Break)").click();

  const breaks = sectionBreaks(page);
  await expect(breaks).toHaveCount(2);
  await page.keyboard.press("Control+Z");
  await expect(breaks).toHaveCount(1);
});
