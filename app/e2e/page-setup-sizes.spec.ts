import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

const seed = defaultSeed;

test.beforeEach(async ({ page }) => {
  await page.context().route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.protocol === "data:" || url.protocol === "blob:") {
      await route.continue();
    } else {
      await route.abort();
    }
  });
  await installTauriFs(page, seed);
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("Welcome.md")).toBeVisible();
  await page.getByText("Welcome.md").click();
  await page.getByRole("group", { name: "Layout mode" }).getByRole("button", { name: "Document" }).click();
});

function pageSizeSelect(page: import("@playwright/test").Page) {
  // PageSetup.tsx:198-205: the select is the only one containing the page-size option values.
  return page.locator("select").filter({ has: page.locator("option[value='letter']") });
}

async function openPageSetup(page: import("@playwright/test").Page) {
  // FormatToolbar.tsx:622-626: real entry point and accessible name.
  await page.getByRole("button", { name: "Page Setup" }).click();
  await expect(page.getByText("Page Setup", { exact: true })).toBeVisible();
}

test("Page Setup offers every page size and applies real Letter and A4 dimensions", async ({ page }) => {
  await openPageSetup(page);
  const sizes = pageSizeSelect(page);
  await expect(sizes).toBeVisible();
  const values = await sizes.locator("option").evaluateAll((options) => options.map((option) => option.value));
  expect(values.length).toBeGreaterThan(1);

  for (const value of values) {
    await sizes.selectOption(value);
    await expect(sizes).toHaveValue(value);
  }

  await sizes.selectOption("letter");
  const letterPage = page.locator(".fs-doc-stage > div").first();
  await expect(letterPage).toBeVisible();
  const letterBox = await letterPage.boundingBox();
  expect(letterBox).not.toBeNull();
  expect((letterBox?.width ?? 0) / (letterBox?.height ?? 1)).toBeCloseTo(8.5 / 11, 2);

  await sizes.selectOption("a4");
  await expect(sizes).toHaveValue("a4");
  const a4Box = await letterPage.boundingBox();
  expect(a4Box).not.toBeNull();
  expect((a4Box?.width ?? 0) / (a4Box?.height ?? 1)).toBeCloseTo(210 / 297, 2);
});

test("Page Setup retains the selected size after closing and reopening", async ({ page }) => {
  await openPageSetup(page);
  const sizes = pageSizeSelect(page);
  await sizes.selectOption("a4");
  await expect(sizes).toHaveValue("a4");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByText("Page Setup", { exact: true })).toHaveCount(0);
  await openPageSetup(page);
  await expect(pageSizeSelect(page)).toHaveValue("a4");
});
