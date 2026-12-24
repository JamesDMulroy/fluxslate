import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

// Drives the REAL App.tsx / workspaceSlice / Editor / FileTree / Tabs against a faithful
// in-memory backend behind Tauri v2's real IPC entry point. Only the disk layer is simulated;
// every component, store action, and the markdown round-trip run unmodified.

test.beforeEach(async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  // Skip the welcome gate so we land directly in the workspace shell.
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
});

async function openSeededWorkspace(page: import("@playwright/test").Page) {
  await page.goto("/?started");
  await page.getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("Welcome.md")).toBeVisible();
}

test("opening a folder lists the seeded tree", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  await openSeededWorkspace(page);
  await expect(page.getByText("Welcome.md")).toBeVisible();
  await expect(page.getByText("notes", { exact: true })).toBeVisible();
  await page.screenshot({ path: ".artifacts/shots/workspace-open.png", fullPage: true });
  expect(errors, `console errors: ${errors.join("\n")}`).toHaveLength(0);
});

test("opening a file shows its content in the editor", async ({ page }) => {
  await openSeededWorkspace(page);
  await page.getByText("Welcome.md").click();
  await expect(page.locator(".ProseMirror")).toBeVisible();
  await expect(page.locator(".ProseMirror")).toContainText("Welcome");
});

test("create a note, type, save — persists to the backend and tree refreshes", async ({ page }) => {
  await openSeededWorkspace(page);
  await page.getByRole("banner").getByRole("button", { name: /^New note$/i }).click();
  await expect(page.getByText(/Untitled\.md/i).first()).toBeVisible({ timeout: 8000 });
  await page.screenshot({ path: ".artifacts/shots/workspace-newnote.png", fullPage: true });
  const editor = page.locator(".ProseMirror").first();
  await expect(editor).toBeVisible();
  await editor.click();
  await page.keyboard.type(" typed-by-e2e");
  await page.screenshot({ path: ".artifacts/shots/workspace-typed.png", fullPage: true });
  await page.getByRole("banner").getByRole("button", { name: /^Save$/i }).click();

  // New file is present on disk with the typed content.
  await expect.poll(async () => {
    const dump = await page.evaluate(() =>
      (window as unknown as { __TAURI_INTERNALS__: { __dumpFs: () => { files: Record<string, string> } } })
        .__TAURI_INTERNALS__.__dumpFs().files,
    );
    const entry = Object.entries(dump).find(([p]) => /Untitled\.md$/i.test(p));
    return entry ? entry[1] : "";
  }, { timeout: 8000 }).toContain("typed-by-e2e");

  await expect(page.getByText(/Untitled\.md/i).first()).toBeVisible();
});

test("session restore: a persisted root + session.json auto-reopens tabs on load", async ({ page }) => {
  const seed = {
    root: "/workspace",
    files: {
      "/workspace/Welcome.md": "# Welcome\n\nseeded\n",
      "/workspace/.fluxslate/session.json": JSON.stringify({
        openPaths: ["/workspace/Welcome.md"],
        activePath: "/workspace/Welcome.md",
        caretPositions: {},
      }),
    },
    dirs: ["/workspace/.fluxslate"],
  };
  await installTauriFs(page, seed);
  await page.addInitScript(() => {
    localStorage.setItem("fluxslate-onboarded", "1");
    localStorage.setItem("fluxslate.workspace.root", "/workspace");
  });
  await page.goto("/"); // no ?started, no Open-folder click — must auto-restore
  await expect(page.getByLabel("Close Welcome.md")).toBeVisible({ timeout: 8000 });
  await expect(page.locator(".ProseMirror").first()).toContainText("Welcome");
});

test("quick open finds seeded files", async ({ page }) => {
  await openSeededWorkspace(page);
  // Quick open relocated into the header ⋯ overflow menu (declutter pass).
  await page.getByRole("banner").getByRole("button", { name: /^More actions$/i }).click();
  await page.getByRole("banner").getByRole("button", { name: /^Quick open$/i }).click();
  await page.keyboard.type("ideas");
  await expect(page.getByText(/ideas\.md/i).first()).toBeVisible();
});
