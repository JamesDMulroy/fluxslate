import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

// Regression: a markdown (.md) tab must render its markdown as rich content on
// open (so `# Welcome` is an H1, not literal text) AND persist back as markdown
// on save (so the .md file is never overwritten with a TipTap JSON blob). This
// guards the rich-content round-trip pipeline (RichWorkspaceEditor -> RichEditor).

test.beforeEach(async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
});

async function openWorkspace(page: import("@playwright/test").Page) {
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("Welcome.md")).toBeVisible();
}

test("markdown file opens as rich content and saves back as markdown", async ({ page }) => {
  await openWorkspace(page);
  await page.getByText("Welcome.md").click();

  const editor = page.locator(".ProseMirror").first();
  await expect(editor).toBeVisible();

  // `# Welcome` must render as a real H1 heading, not literal "# Welcome" text.
  const h1 = editor.locator("h1");
  await expect(h1).toHaveText("Welcome");
  await expect(editor).not.toContainText("# Welcome");

  // Type a new line at the end of the document.
  const marker = "roundtrip-marker-xyz";
  await editor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.type(marker);
  await expect(editor).toContainText(marker);

  // Save the active tab.
  await page.getByRole("banner").getByRole("button", { name: /^Save$/i }).click();

  // The persisted file must still be MARKDOWN: starts with the original H1,
  // contains the typed text, and is NOT a JSON document.
  await expect
    .poll(
      async () => {
        const dump = await page.evaluate(
          () =>
            (
              window as unknown as {
                __TAURI_INTERNALS__: { __dumpFs: () => { files: Record<string, string> } };
              }
            ).__TAURI_INTERNALS__.__dumpFs().files,
        );
        const entry = Object.entries(dump).find(([p]) => /Welcome\.md$/i.test(p));
        return entry ? entry[1] : "";
      },
      { timeout: 8000 },
    )
    .toContain(marker);

  const saved = await page.evaluate(() => {
    const files = (
      window as unknown as {
        __TAURI_INTERNALS__: { __dumpFs: () => { files: Record<string, string> } };
      }
    ).__TAURI_INTERNALS__.__dumpFs().files;
    const entry = Object.entries(files).find(([p]) => /Welcome\.md$/i.test(p));
    return entry ? entry[1] : "";
  });

  // Still markdown, not a JSON blob.
  expect(saved.trimStart().startsWith("# Welcome")).toBe(true);
  expect(saved).toContain(marker);
  expect(saved.trimStart().startsWith("{")).toBe(false);
  // Sanity: it is not a serialized TipTap document.
  expect(saved).not.toContain('"type":"doc"');
});
