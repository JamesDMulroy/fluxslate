import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

// Final real-UI coverage: file lifecycle (create code file + edit, delete via tree).

test.beforeEach(async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
});

async function openWorkspace(page: import("@playwright/test").Page) {
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("Welcome.md")).toBeVisible();
}

test("create a code file, edit it without hanging, and persist", async ({ page }) => {
  await openWorkspace(page);
  page.once("dialog", (d) => d.accept("snippet.ts"));
  await page.locator("aside").getByRole("button", { name: /^New file$/i }).click();
  await expect(page.getByText("snippet.ts").first()).toBeVisible({ timeout: 8000 });
  const editor = page.locator(".ProseMirror").first();
  await expect(editor).toBeVisible();
  await editor.click();
  await page.keyboard.type("const answer = 42;");
  await expect(editor).toContainText("answer");
  await page.getByRole("banner").getByRole("button", { name: /^Save$/i }).click();
  await expect.poll(async () => {
    const dump = await page.evaluate(() =>
      (window as unknown as { __TAURI_INTERNALS__: { __dumpFs: () => { files: Record<string, string> } } })
        .__TAURI_INTERNALS__.__dumpFs().files,
    );
    const entry = Object.entries(dump).find(([p]) => /snippet\.ts$/i.test(p));
    return entry ? entry[1] : "";
  }, { timeout: 8000 }).toContain("answer = 42");
});

test("delete a file via the tree confirm removes it", async ({ page }) => {
  await openWorkspace(page);
  page.once("dialog", (d) => d.accept());
  const welcomeRow = page.locator("text=Welcome.md").locator("xpath=ancestor::*[self::div][1]");
  await welcomeRow.getByText("del", { exact: true }).first().click();
  await expect(page.getByText("Welcome.md")).toHaveCount(0, { timeout: 8000 });
});
