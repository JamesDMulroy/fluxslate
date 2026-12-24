import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

test.beforeEach(async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click(); // page-setup-sizes.spec.ts:15
  await expect(page.getByText("Welcome.md")).toBeVisible(); // page-setup-sizes.spec.ts:16
  await page.getByText("Welcome.md").click(); // page-setup-sizes.spec.ts:17
  await page.getByRole("group", { name: "Layout mode" }).getByRole("button", { name: "Document" }).click(); // page-setup-sizes.spec.ts:18
});

async function insertLink(page: import("@playwright/test").Page, url: string) {
  const editor = page.getByRole("textbox", { name: "Document text" });
  await editor.click();
  await page.keyboard.press("Control+End");
  await page.getByTitle("Insert Smart Chip").click(); // SmartChipPopup.tsx:124
  await page.getByRole("button", { name: "Link", exact: true }).click(); // SmartChipPopup.tsx:40, 139
  await page.getByPlaceholder("https://...").fill(url); // SmartChipPopup.tsx:176
  await page.getByRole("button", { name: "Insert", exact: true }).click(); // SmartChipPopup.tsx:188
}

test("Link control creates exactly one anchor with the entered href", async ({ page }) => {
  const url = "https://example.com/docs/intro";
  await insertLink(page, url);

  const links = page.locator('.rich-editor-content span[data-type="smart-chip"]'); // SmartChip.tsx:62-70
  await expect(links).toHaveCount(1);
  await expect(links).toHaveAttribute("title", url);
});

test("Link control displays the URL hostname and path as link text", async ({ page }) => {
  await insertLink(page, "https://example.com/docs/intro");

  const link = page.locator('.rich-editor-content span[data-type="smart-chip"]'); // SmartChip.tsx:62-70
  await expect(link).toHaveCount(1);
  await expect(link).toHaveText("example.com/docs/intro");
});
