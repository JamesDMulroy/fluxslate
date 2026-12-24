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

async function insertChecklist(page: import("@playwright/test").Page) {
  const editor = page.locator(".ProseMirror").first();
  await editor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("/checklist");
  await page.getByRole("button", { name: /Checklist\s+Interactive checkbox list/ }).click();
}

test("Insert Checklist creates one task item with a checkbox", async ({ page }) => {
  await insertChecklist(page);

  const checkboxes = page.getByRole("checkbox");
  await expect(checkboxes).toHaveCount(1);
  await expect(checkboxes.first()).toHaveAttribute("type", "checkbox");
});

test("Checklist checkbox toggles the task item done and clear", async ({ page }) => {
  await insertChecklist(page);

  const checkbox = page.getByRole("checkbox");
  const taskItem = page.locator('ul[data-type="taskList"] > li');
  await expect(taskItem).toHaveCount(1);
  await checkbox.click();
  await expect(taskItem).toHaveAttribute("data-checked", "true");
  await checkbox.click();
  await expect(taskItem).toHaveAttribute("data-checked", "false");
});
