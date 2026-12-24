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

function pageSizeSelect(page: import("@playwright/test").Page) {
  return page.locator("select").filter({ has: page.locator("option[value='letter']") });
}

async function typeOverflow(page: import("@playwright/test").Page) {
  const editor = page.getByRole("textbox");
  await editor.click();
  await editor.fill(Array.from({ length: 40 }, (_, i) => `Page-break paragraph ${i + 1}`).join("\n"));
  await expect(page.locator("[data-pb-margin]")).toHaveCount(1, { timeout: 5000 });
}

test("short document has no page-break marker, then overflow adds one", async ({ page }) => {
  await expect(page.locator("[data-pb-margin]")).toHaveCount(0);
  await typeOverflow(page);
  await expect(page.locator("[data-pb-margin]")).toHaveCount(1);
});

test("changing Page Setup from Letter to A5 does not lower marker count", async ({ page }) => {
  await typeOverflow(page);
  const before = await page.locator("[data-pb-margin]").count();
  expect(before).toBeGreaterThanOrEqual(1);

  await page.getByRole("button", { name: "Page Setup" }).click();
  const sizes = pageSizeSelect(page);
  await expect(sizes).toBeVisible();
  await sizes.selectOption("a5");
  await expect(sizes).toHaveValue("a5");
  await expect.poll(() => page.locator("[data-pb-margin]").count()).toBeGreaterThanOrEqual(before);
});
