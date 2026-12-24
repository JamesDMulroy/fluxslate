import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

test("opens, edits, saves and reopens a note with the network blocked", async ({ page }) => {
  // Loads the app twice (open, then reload); a slow computer needs more than the 30 s default.
  test.setTimeout(120_000);
  const aborted: string[] = [];
  await page.context().route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
      await route.continue();
    } else {
      aborted.push(url.href);
      await route.abort();
    }
  });
  await installTauriFs(page, defaultSeed);
  await page.addInitScript(() => {
    localStorage.setItem("fluxslate-onboarded", "1");
    const saved = sessionStorage.getItem("offline-test-files");
    if (!saved) return;
    const files = JSON.parse(saved) as Record<string, string>;
    const tauri = (window as unknown as { __TAURI_INTERNALS__?: { invoke: (cmd: string, args?: Record<string, unknown>) => Promise<unknown> } }).__TAURI_INTERNALS__;
    if (tauri) for (const [path, contents] of Object.entries(files)) void tauri.invoke("fs_write_file", { path, contents });
  });

  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("Welcome.md")).toBeVisible();
  await page.getByText("Welcome.md").first().click();
  const editor = page.locator(".ProseMirror").first();
  await expect(editor).toBeVisible();
  const paragraph = "This note was edited while the network was blocked.";
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type(paragraph);
  await page.getByRole("banner").getByRole("button", { name: /^Save$/i }).click();
  await expect.poll(async () => page.evaluate(() =>
    (window as unknown as { __TAURI_INTERNALS__: { __dumpFs: () => { files: Record<string, string> } } }).__TAURI_INTERNALS__.__dumpFs().files["/workspace/Welcome.md"],
  )).toContain(paragraph);
  await page.evaluate(() => {
    const files = (window as unknown as { __TAURI_INTERNALS__: { __dumpFs: () => { files: Record<string, string> } } }).__TAURI_INTERNALS__.__dumpFs().files;
    sessionStorage.setItem("offline-test-files", JSON.stringify(files));
  });
  await page.reload();
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  // The session reopens Welcome.md, so its name is also on the tab and in the path label; use the tree item.
  const treeItem = page.locator(".fs-tree-name", { hasText: "Welcome.md" });
  await expect(treeItem).toBeVisible();
  await treeItem.click();
  await expect(page.locator(".ProseMirror").first()).toContainText(paragraph);
  expect(aborted).toEqual([]);
});
