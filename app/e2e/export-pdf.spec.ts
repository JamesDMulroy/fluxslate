import { test, expect } from "@playwright/test";
import { promises as fs } from "node:fs";
import { installTauriFs } from "./fixtures/tauri-fs";

const printableText = "Export PDF proof content";
const seed = {
  root: "/workspace",
  files: {
    "/workspace/Welcome.md": `# Welcome\n\n${printableText}\n`,
  },
};

let external: string[] = [];

test.beforeEach(async ({ page }) => {
  external = [];
  await page.context().route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.protocol === "data:" || url.protocol === "blob:") {
      await route.continue();
    } else {
      external.push(url.href);
      await route.abort();
    }
  });
  await installTauriFs(page, seed);
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
});

test("Export PDF is disabled before a workspace is open", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: "More actions" }).click();
  const exportPdf = page.getByRole("button", { name: "Export PDF" });
  await expect(exportPdf).toBeDisabled();
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test("Export PDF prints the open document content", async ({ page }) => {
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("Welcome.md")).toBeVisible();
  await page.getByText("Welcome.md").click();
  await expect(page.getByRole("textbox", { name: "Note text" })).toContainText(printableText);

  await page.getByRole("banner").getByRole("button", { name: "More actions" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.pdf$/);
  const bytes = await fs.readFile(await download.path());
  const text = bytes.toString("latin1");
  expect(text.startsWith("%PDF-")).toBe(true);
  expect(bytes.length).toBeGreaterThan(5000);
  expect(external).toEqual([]);
});
