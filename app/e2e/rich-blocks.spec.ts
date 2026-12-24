import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

// Dependency guard (tiptap 3.35, katex 0.19, codemirror language packs removed):
// code blocks still highlight in two languages and an equation renders with KaTeX,
// with every request to a non-local host blocked and recorded.

const seed = {
  ...defaultSeed,
  files: {
    ...defaultSeed.files,
    "/workspace/add.py": "def add(a, b):\n    return a + b\n",
    "/workspace/add.js": "const add = (a, b) => a + b;\n",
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
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("Welcome.md")).toBeVisible();
});

// Highlighting lives in code tabs (Editor.tsx, lowlight); notes show code fences unhighlighted.
test("code files highlight in two languages offline", async ({ page }) => {
  await page.locator(".fs-tree-name", { hasText: "add.py" }).click();
  await expect(page.locator("pre:visible .hljs-keyword", { hasText: "def" })).toHaveCount(1);
  await page.locator(".fs-tree-name", { hasText: "add.js" }).click();
  await expect(page.locator("pre:visible .hljs-keyword", { hasText: "const" })).toHaveCount(1);
  expect(external).toEqual([]);
});

test("an equation renders with KaTeX offline", async ({ page }) => {
  await page.getByText("Welcome.md").click();
  const editor = page.locator(".ProseMirror").first();
  await editor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("/equation");
  await page.keyboard.press("Enter");
  const rendered = editor.locator(".katex").first();
  await expect(rendered).toBeVisible();
  // The default equation is E = mc^2; KaTeX renders the superscript as its own element.
  await expect(rendered.locator(".msupsub")).toHaveCount(1);
  await expect(rendered.locator(".katex-error")).toHaveCount(0);
  expect(external).toEqual([]);
});

// tiptap 3.35 gives editors role="textbox"; each must keep an accessible name (axe aria-input-field-name).
test("note, code and document editors expose accessible names", async ({ page }) => {
  await page.locator(".fs-tree-name", { hasText: "Welcome.md" }).click();
  await expect(page.getByRole("textbox", { name: "Note text" })).toBeVisible();
  // Page-aware layout: the header's "Layout mode" toggle switches the note to Document.
  await page.getByRole("group", { name: "Layout mode" }).getByRole("button", { name: "Document" }).click();
  await expect(page.getByRole("textbox", { name: "Document text" })).toBeVisible();
  await page.locator(".fs-tree-name", { hasText: "add.py" }).click();
  await expect(page.getByRole("textbox", { name: /^Code: / })).toBeVisible();
  expect(external).toEqual([]);
});

// The Review button's tooltip promises Ctrl+Shift+E; the shortcut must do what the button does.
test("Ctrl+Shift+E toggles suggesting mode like the Review button", async ({ page }) => {
  await page.locator(".fs-tree-name", { hasText: "Welcome.md" }).click();
  const button = page.getByRole("button", { name: "Toggle Suggesting Mode (Ctrl+Shift+E)" });
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("textbox", { name: "Note text" }).click();
  await page.keyboard.press("Control+Shift+E");
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Control+Shift+E");
  await expect(button).toHaveAttribute("aria-pressed", "false");
});

// Help was never mounted before 0.3.0; it now opens from More > Help and from F1.
test("Help opens from the More menu and from F1, and Escape closes it", async ({ page }) => {
  const help = page.getByRole("dialog", { name: "FluxSlate Help" });
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("button", { name: "Help (F1)" }).click();
  await expect(help).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(help).toHaveCount(0);
  await page.keyboard.press("F1");
  await expect(help).toBeVisible();
  await expect(help.getByRole("heading", { name: "FluxSlate Help" })).toBeVisible();
  expect(external).toEqual([]);
});
