import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

// FluxSheets -> FluxSlate interop: an HTML <table> on the clipboard (what FluxSheets now
// writes when you copy a range) must paste into a FluxSlate document as a REAL table, not
// tab-separated plain text. Drives the real App.tsx / RichEditor / TipTap Table schema.

test.beforeEach(async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
});

async function openNote(page: import("@playwright/test").Page) {
  await page.goto("/?started");
  await page.getByRole("button", { name: /^Open folder$/i }).click();
  await page.getByText("Welcome.md").click();
  await page.locator(".ProseMirror").waitFor();
}

const SHEET_HTML =
  "<table><tbody>" +
  "<tr><td style=\"font-weight:700\">Item</td><td style=\"font-weight:700\">Qty</td></tr>" +
  "<tr><td>Apples</td><td>12</td></tr>" +
  "<tr><td>Pears</td><td>7</td></tr>" +
  "</tbody></table>";

// Table with a right-aligned numeric column — mirrors what FluxSheets writes for numbers.
const SHEET_HTML_ALIGNED =
  "<table><tbody>" +
  "<tr><td>Product</td><td style=\"text-align:right\">Price</td></tr>" +
  "<tr><td>Widget</td><td style=\"text-align:right\">9.99</td></tr>" +
  "</tbody></table>";

test("pasting a spreadsheet HTML table renders a real table (not plain text)", async ({ page }) => {
  await openNote(page);
  const editor = page.locator(".ProseMirror");
  await editor.click();

  await page.evaluate((html) => {
    const dt = new DataTransfer();
    dt.setData("text/html", html);
    dt.setData("text/plain", "Item\tQty\nApples\t12\nPears\t7");
    const el = document.querySelector(".ProseMirror")!;
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  }, SHEET_HTML);

  // A real ProseMirror table node, with the cell content — proves it parsed the <table>,
  // not the tab-separated fallback.
  await expect(editor.locator("table")).toBeVisible();
  await expect(editor.locator("table")).toContainText("Apples");
  await expect(editor.locator("table")).toContainText("12");
  const cellCount = await editor.locator("table td, table th").count();
  expect(cellCount).toBeGreaterThanOrEqual(6);
});

test("pasting a spreadsheet table preserves right text-align on numeric cells", async ({ page }) => {
  await openNote(page);
  const editor = page.locator(".ProseMirror");
  await editor.click();

  await page.evaluate((html) => {
    const dt = new DataTransfer();
    dt.setData("text/html", html);
    dt.setData("text/plain", "Product\tPrice\nWidget\t9.99");
    const el = document.querySelector(".ProseMirror")!;
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  }, SHEET_HTML_ALIGNED);

  await expect(editor.locator("table")).toBeVisible();

  // The cell carrying style="text-align:right" must render with that alignment preserved.
  // AlignedTableCell.parseHTML captures el.style.textAlign and renderHTML writes it back
  // as an inline style, so we look for a td with style containing "text-align: right".
  const alignedCell = editor.locator('table td[style*="text-align"]').first();
  await expect(alignedCell).toBeVisible();
  const styleAttr = await alignedCell.getAttribute("style");
  expect(styleAttr).toMatch(/text-align\s*:\s*right/i);
});
