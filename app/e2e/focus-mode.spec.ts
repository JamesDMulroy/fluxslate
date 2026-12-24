import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

// Real-UI coverage for FOCUS MODE (App.tsx F11 chord + workspaceSlice focusMode).
// Drives the genuine App shell against the faithful in-memory Tauri FS backend:
// F11 enters distraction-free layout (Shelf/tree + outline hidden, manuscript column
// centred), the state persists across a reload (localStorage fluxslate.focusMode), and
// Escape exits when no overlay is open.

test.beforeEach(async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
});

async function openWorkspace(page: import("@playwright/test").Page) {
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("Welcome.md")).toBeVisible();
}

test("F11 enters focus mode: hides the shelf + outline and centres the column", async ({ page }) => {
  const errors: string[] = [];
  // Full console gate — no filtering. The rich editor previously emitted a
  // setState-in-render warning ("while rendering a different component") because
  // RichEditor wrote the outline into a store App subscribes to during render;
  // that write is now deferred out of render, so this gate must stay clean and
  // will catch any regression of it.
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => { errors.push(`pageerror: ${e.message}`); });

  await openWorkspace(page);
  await page.getByText("Welcome.md").click();
  await expect(page.locator(".ProseMirror").first()).toBeVisible();

  const shell = page.locator("[data-focus-mode]");
  const treeMount = page.getByTestId("filetree-mount");
  // Normal layout: shelf (file tree) + outline rails present.
  await expect(shell).toHaveAttribute("data-focus-mode", "off");
  await expect(page.getByText("Shelf", { exact: true })).toBeVisible();
  await expect(treeMount).toBeVisible();
  await expect(page.getByRole("button", { name: "Focus mode" })).toHaveAttribute("aria-pressed", "false");

  // F11 toggles the app's reserved focus chord (NOT browser fullscreen — App preventDefaults it).
  await page.keyboard.press("F11");
  await expect(shell).toHaveAttribute("data-focus-mode", "on");
  await expect(shell).toHaveClass(/is-focus-mode/);
  // The distraction-free layout hides the side rail, centring the manuscript column.
  // The tree is HIDDEN but must remain MOUNTED in the DOM (it is display:none, not
  // unmounted) so its local expand/collapse state cannot be lost — see the dedicated
  // regression test below.
  await expect(treeMount).toBeAttached();
  await expect(treeMount).toBeHidden();
  await expect(page.getByRole("button", { name: "Focus mode" })).toHaveAttribute("aria-pressed", "true");
  // The editor itself stays fully present and editable in focus mode.
  await expect(page.locator(".ProseMirror").first()).toBeVisible();
  await page.screenshot({ path: ".artifacts/shots/focus-on.png", fullPage: true });

  expect(errors, `console errors: ${errors.join("\n")}`).toHaveLength(0);
});

test("focus mode persists across a reload and Escape exits it", async ({ page }) => {
  await openWorkspace(page);
  await page.getByText("Welcome.md").click();
  await expect(page.locator(".ProseMirror").first()).toBeVisible();

  const shell = page.locator("[data-focus-mode]");
  await page.keyboard.press("F11");
  await expect(shell).toHaveAttribute("data-focus-mode", "on");

  // Persistence: focusMode is stored in localStorage (fluxslate.focusMode) and read at mount.
  await page.reload();
  await expect(page.locator("[data-focus-mode]")).toHaveAttribute("data-focus-mode", "on");
  await expect(page.getByTestId("filetree-mount")).toBeAttached();
  await expect(page.getByTestId("filetree-mount")).toBeHidden();

  // Escape exits focus mode (no overlay open), restoring the shelf.
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-focus-mode]")).toHaveAttribute("data-focus-mode", "off");
  await expect(page.getByText("Shelf", { exact: true })).toBeVisible();
  await expect(page.getByTestId("filetree-mount")).toBeVisible();
});

test("the header focus toggle also enters and exits focus mode", async ({ page }) => {
  await openWorkspace(page);
  await page.getByText("Welcome.md").click();

  const toggle = page.getByTestId("focus-mode-toggle");
  const shell = page.locator("[data-focus-mode]");

  await toggle.click();
  await expect(shell).toHaveAttribute("data-focus-mode", "on");
  await expect(page.getByTestId("filetree-mount")).toBeHidden();

  await toggle.click();
  await expect(shell).toHaveAttribute("data-focus-mode", "off");
  await expect(page.getByText("Shelf", { exact: true })).toBeVisible();
  await expect(page.getByTestId("filetree-mount")).toBeVisible();
});

test("focus mode hides the tree without unmounting it — a collapsed folder stays collapsed across F11 on/off (regression)", async ({ page }) => {
  await openWorkspace(page);
  await page.getByText("Welcome.md").click();
  await expect(page.locator(".ProseMirror").first()).toBeVisible();

  const treeMount = page.getByTestId("filetree-mount");
  const ideas = page.getByText("ideas.md", { exact: true });

  // The seeded "notes" folder is expanded by default, so its child is visible.
  await expect(treeMount).toBeVisible();
  await expect(ideas).toBeVisible();

  // Manually collapse the folder — this lives only in FileTree's local useState.
  // Click the left edge (glyph/name), not the row centre: the hover-revealed row
  // actions overlay the centre and would swallow the toggle.
  await page.locator("button.fs-tree-dir").first().click({ position: { x: 18, y: 15 } });
  await expect(ideas).toHaveCount(0);

  // Enter focus mode: the tree must be HIDDEN but still ATTACHED (display:none, not
  // removed from the DOM). If it were unmounted, its local state would be discarded.
  await page.keyboard.press("F11");
  await expect(page.locator("[data-focus-mode]")).toHaveAttribute("data-focus-mode", "on");
  await expect(treeMount).toBeAttached();
  await expect(treeMount).toBeHidden();

  // Leave focus mode: because the tree was only hidden (never unmounted), its
  // collapse state survived — the folder is STILL collapsed and ideas.md is still
  // absent. If focus mode had unmounted <FileTree>, remounting would reset the
  // folder to expanded and ideas.md would reappear (the state-loss regression).
  await page.keyboard.press("F11");
  await expect(page.locator("[data-focus-mode]")).toHaveAttribute("data-focus-mode", "off");
  await expect(treeMount).toBeVisible();
  await expect(ideas).toHaveCount(0);
});
