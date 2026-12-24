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

const columns = (page: import("@playwright/test").Page) => page.locator('[data-type="columns"]');

test("inserting columns creates two editable column elements", async ({ page }) => {
  await page.getByTitle("Insert Columns").click();
  await page.getByRole("button", { name: "2 Columns", exact: true }).click();

  const layout = columns(page);
  await expect(layout).toHaveCount(1);
  await expect(layout.locator("textarea")).toHaveCount(2);
  await expect(layout.locator("textarea").first()).toHaveAttribute("placeholder", "Column 1");

  await layout.locator("textarea").first().fill("first column text");
  await expect(layout.locator("textarea").first()).toHaveValue("first column text");
  await expect(layout.locator("textarea").nth(1)).toHaveValue("");
});

test("the three-column option creates three column elements", async ({ page }) => {
  await page.getByTitle("Insert Columns").click();
  await page.getByRole("button", { name: "3 Columns", exact: true }).click();

  const layout = columns(page);

  await expect(layout.locator("textarea")).toHaveCount(3);
  await expect(layout.locator("textarea").nth(2)).toHaveAttribute("placeholder", "Column 3");
});
