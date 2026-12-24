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
  await page.getByText("Welcome.md").click();
  await page.getByRole("group", { name: "Layout mode" }).getByRole("button", { name: "Document" }).click();
});

const blockquotes = (page: import("@playwright/test").Page) => page.locator("blockquote");

test("Blockquote wraps the current paragraph containing typed text", async ({ page }) => {
  const editor = page.getByRole("textbox", { name: "Document text" });
  await editor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" quoted text");
  await page.getByTitle("Blockquote").click();

  await expect(blockquotes(page)).toHaveCount(1);
  await expect(blockquotes(page)).toContainText("quoted text");
});

test("Blockquote toggles off while keeping the typed text", async ({ page }) => {
  const editor = page.getByRole("textbox", { name: "Document text" });
  await editor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" quoted text");
  const quoteButton = page.getByTitle("Blockquote");
  await quoteButton.click();
  await expect(blockquotes(page)).toHaveCount(1);
  await quoteButton.click();

  await expect(blockquotes(page)).toHaveCount(0);
  await expect(editor).toContainText("quoted text");
});
