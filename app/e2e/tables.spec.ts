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
  await page.locator(".fs-tree-name", { hasText: "Welcome.md" }).click();
  await page.getByRole("group", { name: "Layout mode" }).getByRole("button", { name: "Document" }).click();
});

async function insertTable(page: import("@playwright/test").Page) {
  const editor = page.getByRole("textbox", { name: "Document text" });
  await editor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("/");
  // SlashCommandMenu.tsx:113: the table command label is "Table".
  await page.getByText("Table", { exact: true }).click();
}

test("slash Table inserts the claimed 3 by 3 table and keeps text in its first cell", async ({ page }) => {
  await insertTable(page);
  const table = page.locator("table");
  await expect(table).toHaveCount(1);
  await expect(table.locator("tr")).toHaveCount(3);
  const firstRow = table.locator("tr").first();
  await expect(firstRow.locator("th, td")).toHaveCount(3);

  const firstCell = firstRow.locator("th, td").first();
  await firstCell.click();
  await page.keyboard.type("first cell proof");
  await expect(firstCell).toContainText("first cell proof");
});

test("Table toolbar can add exactly one row and one column", async ({ page }) => {
  await insertTable(page);
  const table = page.locator("table");
  await expect(table.locator("tr")).toHaveCount(3);
  await expect(table.locator("tr").first().locator("th, td")).toHaveCount(3);

  await table.locator("tr").first().locator("th, td").first().click();
  // FormatToolbar.tsx:504: title="Table" is the table toolbar control.
  await page.getByRole("button", { name: "Table", exact: true }).click();
  // FormatToolbar.tsx:522: the row control is labelled "Insert Row Below".
  await page.getByRole("button", { name: "Insert Row Below" }).click();
  await expect(table.locator("tr")).toHaveCount(4);

  await page.getByRole("button", { name: "Table", exact: true }).click();
  // FormatToolbar.tsx:524: the column control is labelled "Insert Column Right".
  await page.getByRole("button", { name: "Insert Column Right" }).click();
  await expect(table.locator("tr").first().locator("th, td")).toHaveCount(4);
});
