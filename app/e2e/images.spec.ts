import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

const seed = defaultSeed;
const pngDataUrl =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

async function openWelcomeDocument(page: import("@playwright/test").Page) {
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
}

async function dropPng(page: import("@playwright/test").Page) {
  const editor = page.locator(".rich-editor-scroll");
  await expect(editor).toBeVisible();
  await editor.evaluate((element, dataUrl) => {
    const binary = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const file = new File([bytes], "pixel.png", { type: "image/png" });
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(file);
    element.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer }));
  }, pngDataUrl);
}

test.beforeEach(async ({ page }) => openWelcomeDocument(page));

test("dropping a PNG inserts exactly one image with a source", async ({ page }) => {
  await dropPng(page);
  const images = page.locator(".rich-editor-scroll img");
  await expect(images).toHaveCount(1);
  expect(await images.getAttribute("src")).not.toBe("");
});

test("a dropped PNG loads with a positive natural width", async ({ page }) => {
  await dropPng(page);
  const image = page.locator(".rich-editor-scroll img");
  await expect(image).toHaveCount(1);
  await expect.poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});
