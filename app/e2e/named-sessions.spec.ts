import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

// Real-UI coverage for NAMED SESSIONS (components/SessionsPanel.tsx +
// lib/namedSessions.ts). Saves the current set of open tabs (+ the active one)
// under a name, mutates the workspace, restores the named session and asserts the
// tabs and active file come back, then deletes the session. Sessions are written
// through the confined fs layer to `.fluxslate/sessions.json`; every mutation is an
// explicit click — hover never commits.

test.beforeEach(async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
});

async function openWorkspace(page: import("@playwright/test").Page) {
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("Welcome.md")).toBeVisible();
}

test("save a named session, mutate tabs, restore it, then delete it", async ({ page }) => {
  const errors: string[] = [];
  // Full console gate — no filtering. The rich editor previously emitted a
  // setState-in-render warning ("while rendering a different component") because
  // RichEditor wrote the outline into a store App subscribes to during render;
  // that write is now deferred out of render, so this gate must stay clean and
  // will catch any regression of it.
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => { errors.push(`pageerror: ${e.message}`); });

  await openWorkspace(page);

  // Open two files; make Welcome.md the active one (opened last).
  await page.getByText("ideas.md").click();
  await page.getByText("Welcome.md").click();
  await expect(page.getByLabel("Close Welcome.md")).toBeVisible();
  await expect(page.getByLabel("Close ideas.md")).toBeVisible();

  // Save the current workspace under a name.
  await page.getByTestId("sessions-open").click();
  await expect(page.getByTestId("sessions-panel")).toBeVisible();
  await page.getByTestId("sessions-name-input").fill("chapter-one");
  await page.getByTestId("sessions-save").click();
  const row = page.getByTestId("session-row-chapter-one");
  await expect(row).toBeVisible();
  await expect(row).toContainText("2 tabs");
  await page.screenshot({ path: ".artifacts/shots/sessions-saved.png", fullPage: true });

  // Close the panel (Escape from the name field), then mutate: close the ideas tab.
  await page.getByTestId("sessions-name-input").click();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("sessions-panel")).toHaveCount(0);
  await page.getByLabel("Close ideas.md").click();
  await expect(page.getByLabel("Close ideas.md")).toHaveCount(0);

  // Restore the named session — tabs + active file come back.
  await page.getByTestId("sessions-open").click();
  await page.getByTestId("session-row-chapter-one").getByTestId("session-open").click();
  await expect(page.getByTestId("sessions-panel")).toHaveCount(0);
  await expect(page.getByLabel("Close Welcome.md")).toBeVisible();
  await expect(page.getByLabel("Close ideas.md")).toBeVisible();
  // Active file restored to Welcome.md (the active one at save time).
  await expect(page.locator(".ProseMirror").first()).toContainText("Welcome");

  // The session persisted through the confined fs layer.
  const dump = await page.evaluate(() =>
    (window as unknown as { __TAURI_INTERNALS__: { __dumpFs: () => { files: Record<string, string> } } })
      .__TAURI_INTERNALS__.__dumpFs().files,
  );
  const sessionsFile = Object.entries(dump).find(([p]) => /sessions\.json$/i.test(p));
  expect(sessionsFile, "sessions.json written to disk").toBeTruthy();
  expect(sessionsFile![1]).toContain("chapter-one");

  // Delete the session.
  await page.getByTestId("sessions-open").click();
  await page.getByTestId("session-row-chapter-one").getByTestId("session-delete").click();
  await expect(page.getByTestId("session-row-chapter-one")).toHaveCount(0);
  await expect(page.getByText(/No saved sessions yet/i)).toBeVisible();

  expect(errors, `console errors: ${errors.join("\n")}`).toHaveLength(0);
});

test("Escape closes the Sessions panel from anywhere, not only from the name input", async ({ page }) => {
  await openWorkspace(page);
  await page.getByText("Welcome.md").click();

  await page.getByTestId("sessions-open").click();
  const panel = page.getByTestId("sessions-panel");
  await expect(panel).toBeVisible();

  // Save a session so the list has a focusable, non-input control.
  await page.getByTestId("sessions-name-input").fill("keep");
  await page.getByTestId("sessions-save").click();
  await expect(page.getByTestId("session-row-keep")).toBeVisible();

  // Move focus OFF the name input onto a row-action button, then press Escape.
  // Before the document-level handler, Escape only closed the panel when focus sat
  // in the name/rename input; from a row action (or anywhere else) it did nothing.
  await page.getByTestId("session-row-keep").getByTestId("session-rename").focus();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
});

test("rename a named session in place", async ({ page }) => {
  await openWorkspace(page);
  await page.getByText("Welcome.md").click();

  await page.getByTestId("sessions-open").click();
  await page.getByTestId("sessions-name-input").fill("draft");
  await page.getByTestId("sessions-save").click();
  await expect(page.getByTestId("session-row-draft")).toBeVisible();

  // Enter inline rename, type a new name, confirm.
  await page.getByTestId("session-row-draft").getByTestId("session-rename").click();
  const renameInput = page.getByTestId("session-rename-input");
  await expect(renameInput).toBeVisible();
  await renameInput.fill("final-draft");
  await page.getByTestId("session-rename-commit").click();

  await expect(page.getByTestId("session-row-final-draft")).toBeVisible();
  await expect(page.getByTestId("session-row-draft")).toHaveCount(0);
});
