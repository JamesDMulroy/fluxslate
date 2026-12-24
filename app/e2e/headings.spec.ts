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

test("Heading 1, 2, and 3 apply to the current paragraph", async ({ page }) => {
  await page.getByText("Welcome.md", { exact: true }).last().click();
  const editor = page.getByRole("textbox", { name: "Document text" });
  await editor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Heading proof");

  for (const level of [1, 2, 3]) {
    await page.getByRole("button", { name: "Paragraph style" }).click();
    await page.getByRole("menuitem", { name: `Heading ${level}` }).click();
    const heading = page.locator(`h${level}`, { hasText: "Heading proof" });
    await expect(heading).toHaveCount(1);
    await expect(heading).toHaveText("Heading proof");
  }
});

test("Normal text changes a heading back to a paragraph", async ({ page }) => {
  await page.getByText("Welcome.md", { exact: true }).last().click();
  const editor = page.getByRole("textbox", { name: "Document text" });
  await editor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Paragraph proof");
  await page.getByRole("button", { name: "Paragraph style" }).click();
  await page.getByRole("menuitem", { name: "Heading 1" }).click();
  await expect(page.locator("h1", { hasText: "Paragraph proof" })).toHaveCount(1);

  await page.getByRole("button", { name: "Paragraph style" }).click();
  await page.getByRole("menuitem", { name: "Body text" }).click();
  await expect(page.locator("h1", { hasText: "Paragraph proof" })).toHaveCount(0);
  await expect(page.locator("p", { hasText: "Paragraph proof" })).toHaveCount(1);
});
