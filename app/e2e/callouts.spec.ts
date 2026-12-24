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

function editor(page: import("@playwright/test").Page) {
  return page.locator("[contenteditable='true']").last();
}

async function insertInfoCallout(page: import("@playwright/test").Page) {
  const doc = editor(page);
  await doc.click();
  await doc.press("Control+End");
  await doc.press("Enter");
  await doc.press("/");
  await page.getByRole("button", { name: "Info Callout" }).click();
}

test("slash Info Callout inserts exactly one real callout block", async ({ page }) => {
  await insertInfoCallout(page);

  const callouts = page.locator(".callout-block[data-type='callout']");
  await expect(callouts).toHaveCount(1);
  await expect(callouts).toHaveAttribute("data-type", "callout");
});

test("callout text stays inside the block and switching kind changes its source attribute", async ({ page }) => {
  await insertInfoCallout(page);

  const callout = page.locator(".callout-block[data-type='callout']");
  const message = callout.locator("textarea");
  await message.fill("Bring the launch notes.");
  await message.blur();
  await expect(callout.locator("textarea")).toHaveValue("Bring the launch notes.");

  await callout.locator("button[title='Warning']").click();
  await expect(callout).toHaveClass(/border-yellow-500/);
});
