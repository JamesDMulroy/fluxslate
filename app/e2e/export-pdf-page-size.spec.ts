import { test, expect } from "@playwright/test";
import { promises as fs } from "node:fs";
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

async function openPageSetup(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: "Page Setup" }).click();
  await expect(page.getByText("Page Setup", { exact: true })).toBeVisible();
}

async function exportAndReadPdf(page: import("@playwright/test").Page) {
  await page.getByRole("banner").getByRole("button", { name: "More actions" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.pdf$/);
  const bytes = await fs.readFile(await download.path());
  const text = bytes.toString("latin1");
  expect(text.startsWith("%PDF-")).toBe(true);
  expect(bytes.length).toBeGreaterThan(5000);
  return text;
}

test("PDF export uses the exact Letter page size", async ({ page }) => {
  await openPageSetup(page);
  const sizes = page.locator("select").filter({ has: page.locator("option[value='letter']") });
  await sizes.selectOption("letter");
  await expect(sizes).toHaveValue("letter");

  const text = await exportAndReadPdf(page);
  const mediaBox = text.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);
  expect(mediaBox).not.toBeNull();
  expect(Number(mediaBox![1])).toBeCloseTo(612, 0);
  expect(Number(mediaBox![2])).toBeCloseTo(792, 0);
});

test("PDF export switches from Letter to the exact A4 page size", async ({ page }) => {
  await openPageSetup(page);
  const sizes = page.locator("select").filter({ has: page.locator("option[value='letter']") });
  await sizes.selectOption("a4");
  await expect(sizes).toHaveValue("a4");

  const text = await exportAndReadPdf(page);
  const mediaBox = text.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);
  expect(mediaBox).not.toBeNull();
  expect(Number(mediaBox![1])).toBeCloseTo(595.28, 0);
  expect(Number(mediaBox![2])).toBeCloseTo(841.89, 0);
});
