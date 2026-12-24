import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

test.beforeEach(async ({ page }) => {
  await page.route("**/*", async (route) => {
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

test("a plain URL does not create a link preview", async ({ page }) => {
  const editor = page.locator('[contenteditable="true"]').first();
  await editor.click();
  await editor.pressSequentially("https://example.com");

  await expect(page.locator('a[href="https://example.com"]')).toHaveCount(0);
});

test("applying a bookmark URL creates exactly one preview without a network request", async ({ page }) => {
  // The bookmark block is inserted from the slash menu; it then asks for its URL.
  const doc = page.locator("[contenteditable='true']").last();
  await doc.click();
  await doc.press("Control+End");
  await doc.press("Enter");
  await doc.press("/");
  await page.getByRole("button", { name: /^Bookmark/ }).click();

  const urlInput = page.getByPlaceholder("https://example.com", { exact: true });
  await expect(urlInput).toBeVisible();
  await urlInput.fill("https://example.com");
  await page.getByRole("button", { name: "Bookmark", exact: true }).click();

  const preview = page.locator('a[href="https://example.com"]');
  await expect(preview).toHaveCount(1);
  await expect(preview).toContainText("example.com");
});
