import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

const seed = defaultSeed;

function marginButton(page: import("@playwright/test").Page, label: string) {
  return page.getByText(label, { exact: true }).locator("..").getByRole("button");
}

async function setMargin(page: import("@playwright/test").Page, label: string, value: string) {
  const control = marginButton(page, label);
  await control.click();
  const input = page.getByText(label, { exact: true }).locator("..").locator("input");
  await input.fill(value);
  await input.press("Enter");
  return control;
}

function marginPageElement(page: import("@playwright/test").Page) {
  return page.locator(".ProseMirror").first().locator('xpath=ancestor::*[contains(@style,"padding")][1]');
}

async function expectPageMargins(page: import("@playwright/test").Page) {
  // RichEditor places the ProseMirror editor inside a style wrapper; the
  // content layer that carries the print margins is the nearest padded ancestor.
  const pageElement = marginPageElement(page);
  await expect(pageElement).toHaveCSS("padding-top", "120px");
  await expect(pageElement).toHaveCSS("padding-bottom", "192px");
  await expect(pageElement).toHaveCSS("padding-left", "144px");
  await expect(pageElement).toHaveCSS("padding-right", "48px");
}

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
  await page.getByRole("button", { name: "Page Setup" }).click();
  await expect(page.getByText("Margins (inches)", { exact: true })).toBeVisible();
});

test("Page Setup changes all four document margins", async ({ page }) => {
  const top = await setMargin(page, "Top", "1.25");
  await expect(top).toHaveText("1.250");
  await expect(marginPageElement(page)).toHaveCSS("padding-top", "120px");
  const bottom = await setMargin(page, "Bottom", "2");
  await expect(bottom).toHaveText("2.000");
  await expect(marginPageElement(page)).toHaveCSS("padding-bottom", "192px");
  const left = await setMargin(page, "Left", "1.5");
  await expect(left).toHaveText("1.500");
  await expect(marginPageElement(page)).toHaveCSS("padding-left", "144px");
  const right = await setMargin(page, "Right", "0.5");
  await expect(right).toHaveText("0.500");
  await expectPageMargins(page);
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Page Setup" }).click();
  await expectPageMargins(page);
});

test("invalid margin input is clamped or refused and values persist after reopen", async ({ page }) => {
  const top = await setMargin(page, "Top", "1.25");
  await expect(top).toHaveText("1.250");

  const bottom = marginButton(page, "Bottom");
  await bottom.click();
  const bottomInput = page.getByText("Bottom", { exact: true }).locator("..").locator("input");
  await bottomInput.fill("-2");
  await bottomInput.press("Enter");
  await expect(bottom).toHaveText("0.000");

  const left = marginButton(page, "Left");
  const leftBeforeInvalid = await left.textContent();
  await left.click();
  const leftInput = page.getByText("Left", { exact: true }).locator("..").locator("input");
  await leftInput.fill("not-a-number");
  await leftInput.press("Enter");
  await expect(left).toHaveText(leftBeforeInvalid ?? "");

  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByText("Margins (inches)", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Page Setup" }).click();
  await expect(page.getByText("Margins (inches)", { exact: true })).toBeVisible();
  await expect(marginButton(page, "Top")).toHaveText("1.250");
  await expect(marginButton(page, "Bottom")).toHaveText("0.000");
  await expect(marginButton(page, "Left")).toHaveText(leftBeforeInvalid ?? "");
  await expect(page.locator(".ProseMirror").first()).toBeVisible();
});
