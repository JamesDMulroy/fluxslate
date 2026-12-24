import { test, expect, type Page } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

// Real-UI coverage for the MACRO RECORDER (App.tsx Ctrl+Shift+M + header button +
// MacroPanel + macroStore + App-level transaction capture). Drives the genuine
// App shell against the in-memory Tauri FS backend: record what is typed into the
// live TipTap editor (captured from the ProseMirror transaction stream via the
// exposed editor handle — no editor modification), save it under a name, then
// replay it into the active editor. Persistence rides localStorage (fluxslate.macros).

test.beforeEach(async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  // Playwright isolates storage per test, so the macro list starts empty; no
  // manual clear is needed (and clearing here would also wipe on reload).
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
});

async function openNote(page: Page) {
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("Welcome.md")).toBeVisible();
  await page.getByText("Welcome.md").click();
  await expect(page.locator(".ProseMirror")).toBeVisible();
}

test("Ctrl+Shift+M opens the macro panel", async ({ page }) => {
  await openNote(page);
  await expect(page.getByTestId("macro-panel")).toHaveCount(0);
  await page.keyboard.press("Control+Shift+M");
  await expect(page.getByTestId("macro-panel")).toBeVisible();
  await expect(page.getByTestId("macro-record")).toBeVisible();
});

test("record typing → name → save → replay doubles the text", async ({ page }) => {
  await openNote(page);
  const editor = page.locator(".ProseMirror").first();

  // Clear the seeded note to a blank paragraph for a deterministic assertion.
  await editor.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Delete");

  // Open the recorder and start capturing.
  await page.getByTestId("macro-open").click();
  await expect(page.getByTestId("macro-panel")).toBeVisible();
  await page.getByTestId("macro-record").click();
  await expect(page.getByTestId("macro-recording-indicator")).toBeVisible();

  // Type into the editor while recording (panel is non-modal, stays mounted).
  await editor.click();
  await page.keyboard.type("Hello");
  await expect(editor).toContainText("Hello");
  await expect(page.getByTestId("macro-recording-indicator")).toContainText("5");

  // Stop, name, and save the macro.
  await page.getByTestId("macro-stop").click();
  await page.getByTestId("macro-name").fill("greeting");
  await page.getByTestId("macro-save").click();
  await expect(page.getByTestId("macro-item")).toHaveCount(1);
  await expect(page.getByTestId("macro-item")).toContainText("greeting");

  // Move to the end of the document and replay — the recorded text is inserted
  // again, so the editor now reads "HelloHello".
  await editor.click();
  await page.keyboard.press("Control+End");
  await page.getByTestId("macro-replay").click();
  await expect(editor).toContainText("HelloHello");
});

test("replay round-trips code with < > & literally (no HTML parsing)", async ({ page }) => {
  await openNote(page);
  const editor = page.locator(".ProseMirror").first();

  await editor.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Delete");

  await page.getByTestId("macro-open").click();
  await page.getByTestId("macro-record").click();

  // Record a line of code containing the exact characters that a raw-string
  // insertContent would parse as HTML (`<b>` tag, `&` entity) and corrupt.
  await editor.click();
  await page.keyboard.type("if (a < b) & c");
  await expect(editor).toContainText("if (a < b) & c");

  await page.getByTestId("macro-stop").click();
  await page.getByTestId("macro-name").fill("codeline");
  await page.getByTestId("macro-save").click();
  await expect(page.getByTestId("macro-item")).toContainText("if (a < b) & c");

  // Clear and replay — the literal text must come back byte-for-byte, not mangled.
  await editor.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Delete");
  await page.getByTestId("macro-replay").click();
  await expect(editor).toContainText("if (a < b) & c");
  // Prove the angle-bracketed span was NOT swallowed as a <b> element.
  await expect.poll(() => page.evaluate(() => document.querySelector(".ProseMirror")?.textContent))
    .toContain("if (a < b) & c");
});

test("multi-line recording captures paragraph breaks and replays with them", async ({ page }) => {
  await openNote(page);
  const editor = page.locator(".ProseMirror").first();

  await editor.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Delete");

  await page.getByTestId("macro-open").click();
  await page.getByTestId("macro-record").click();

  // Type two lines separated by Enter (a block split) while recording.
  await editor.click();
  await page.keyboard.type("Line1");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Line2");

  await page.getByTestId("macro-stop").click();
  await page.getByTestId("macro-name").fill("twoline");
  await page.getByTestId("macro-save").click();
  // The preview renders captured newlines as ⏎ — proof the Enter was recorded,
  // not dropped (which used to collapse multi-line macros to one run-on line).
  await expect(page.getByTestId("macro-item")).toContainText("Line1⏎Line2");

  // Replay into a cleared editor — both lines come back.
  await editor.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Delete");
  await page.getByTestId("macro-replay").click();
  await expect(editor).toContainText("Line1");
  await expect(editor).toContainText("Line2");
});

test("recording follows the active tab: type after switching tabs is captured", async ({ page }) => {
  await openNote(page); // opens Welcome.md (active)
  // Open a second file — "notes" is expanded by default so ideas.md is visible.
  await page.getByText("ideas.md").click();
  await expect(page.getByLabel("Close ideas.md")).toBeVisible();

  // Re-activate the FIRST tab, then start recording on it.
  await page.getByRole("button", { name: "Welcome.md", exact: true }).click();
  await page.getByTestId("macro-open").click();
  await page.getByTestId("macro-record").click();
  await expect(page.getByTestId("macro-recording-indicator")).toBeVisible();

  // Switch to the SECOND tab and type there. Editors stay mounted (hidden), so
  // without re-attaching the capture to the newly-active editor this typing was
  // silently dropped. The visible editor is the last-mounted (ideas.md).
  await page.getByRole("button", { name: "ideas.md", exact: true }).click();
  const ideasEditor = page.locator(".ProseMirror").last();
  await ideasEditor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("ZZZ");
  await expect(page.getByTestId("macro-recording-indicator")).toContainText("3");

  await page.getByTestId("macro-stop").click();
  await page.getByTestId("macro-name").fill("crosstab");
  await page.getByTestId("macro-save").click();
  // The macro exists and holds the text typed into the SECOND tab.
  await expect(page.getByTestId("macro-item")).toHaveCount(1);
  await expect(page.getByTestId("macro-item")).toContainText("ZZZ");
});

test("saved macros persist across a reload", async ({ page }) => {
  await openNote(page);
  const editor = page.locator(".ProseMirror").first();
  await editor.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Delete");

  await page.getByTestId("macro-open").click();
  await page.getByTestId("macro-record").click();
  await editor.click();
  await page.keyboard.type("Sig");
  await page.getByTestId("macro-stop").click();
  await page.getByTestId("macro-name").fill("sign-off");
  await page.getByTestId("macro-save").click();
  await expect(page.getByTestId("macro-item")).toContainText("sign-off");

  // Reload: the workspace auto-restores and the saved macro is still listed.
  await page.reload();
  await expect(page.getByText("Welcome.md")).toBeVisible();
  await page.getByTestId("macro-open").click();
  await expect(page.getByTestId("macro-item")).toHaveCount(1);
  await expect(page.getByTestId("macro-item")).toContainText("sign-off");
});
