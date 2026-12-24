import { test, expect } from "@playwright/test";
import { installTauriFs, type FsSeed } from "./fixtures/tauri-fs";

// StatusBar encoding + line-ending indicators: detection on open, conversion via
// the dropdowns, and the encoded bytes that land in the (simulated) backend.
// Also covers the Ctrl+P quick-open keybinding.

const utf16leWithBom = (text: string) => [0xff, 0xfe, ...Array.from(Buffer.from(text, "utf16le"))];

const seed: FsSeed = {
  root: "/workspace",
  files: {
    "/workspace/notes/snippet.ts": "const a = 1;\nconst b = 2;\n",
  },
  byteFiles: {
    "/workspace/notes/legacy.md": utf16leWithBom("# Legacy\r\n\r\nOld bytes.\r\n"),
  },
  dirs: ["/workspace/notes"],
};

interface FsDump {
  files: Record<string, string>;
  byteFiles: Record<string, number[]>;
}

const dumpFs = (page: import("@playwright/test").Page): Promise<FsDump> =>
  page.evaluate(() =>
    (window as unknown as { __TAURI_INTERNALS__: { __dumpFs: () => FsDump } })
      .__TAURI_INTERNALS__.__dumpFs(),
  );

test.beforeEach(async ({ page }) => {
  await installTauriFs(page, seed);
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
});

async function openSeededWorkspace(page: import("@playwright/test").Page) {
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("snippet.ts").first()).toBeVisible();
}

test("code tab shows encoding + line ending; LF -> CRLF conversion persists on save", async ({ page }) => {
  await openSeededWorkspace(page);
  await page.getByText("snippet.ts").first().click();

  // Indicators reflect the detected facts (UTF-8, LF).
  const eolTrigger = page.getByRole("button", { name: /^Line endings: LF/ });
  await expect(eolTrigger).toBeVisible();
  await expect(page.getByRole("button", { name: /^Encoding: UTF-8/ })).toBeVisible();

  // Convert line endings via the dropdown; the tab goes dirty.
  await eolTrigger.click();
  await page.getByRole("button", { name: "Convert to CRLF" }).click();
  await expect(page.getByRole("button", { name: /^Line endings: CRLF/ })).toBeVisible();
  await expect(page.getByText("Modified")).toBeVisible();

  await page.getByRole("banner").getByRole("button", { name: /^Save$/i }).click();
  await expect.poll(async () => (await dumpFs(page)).files["/workspace/notes/snippet.ts"] ?? "", { timeout: 8000 })
    .toBe("const a = 1;\r\nconst b = 2;\r\n");
});

test("encoding conversion writes UTF-16 LE bytes + BOM and re-detects on reopen", async ({ page }) => {
  await openSeededWorkspace(page);
  await page.getByText("snippet.ts").first().click();

  await page.getByRole("button", { name: /^Encoding: UTF-8/ }).click();
  await page.getByRole("button", { name: "UTF-16 LE", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Encoding: UTF-16 LE/ })).toBeVisible();

  await page.getByRole("banner").getByRole("button", { name: /^Save$/i }).click();
  await expect.poll(async () => {
    const bytes = (await dumpFs(page)).byteFiles["/workspace/notes/snippet.ts"];
    return bytes ? bytes.slice(0, 2) : [];
  }, { timeout: 8000 }).toEqual([0xff, 0xfe]);

  // Reopen: the BOM is detected from the persisted bytes, not from tab state.
  // (This test only converted the encoding, so the saved content is still LF.)
  await page.getByRole("button", { name: "Close snippet.ts" }).click();
  await page.getByText("snippet.ts").first().click();
  await expect(page.getByRole("button", { name: /^Encoding: UTF-16 LE/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Line endings: LF/ })).toBeVisible();
  await expect(page.locator(".ProseMirror").first()).toContainText("const a = 1");
});

test("rich tab detects a seeded UTF-16 LE file and shows it in the status bar", async ({ page }) => {
  await openSeededWorkspace(page);
  await page.getByText("legacy.md").first().click();

  await expect(page.locator(".ProseMirror").first()).toContainText("Legacy", { timeout: 8000 });
  await expect(page.getByRole("button", { name: /^Encoding: UTF-16 LE/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Line endings: CRLF/ })).toBeVisible();
});

test("Ctrl+P opens quick open", async ({ page }) => {
  await openSeededWorkspace(page);
  await page.keyboard.press("Control+p");
  await expect(page.getByPlaceholder("Search by file name or path…")).toBeVisible();
});
