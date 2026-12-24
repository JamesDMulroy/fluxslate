import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

// Verifies the workspace REST API bridge end-to-end at the handler->store->FS layer by calling
// window.__wsApi (the exact function the api-request listener dispatches to). The HTTP->event
// transport is the existing api.rs /api/action -> query_frontend("<action>", params) path,
// verified separately against the desktop shell.

type WsApi = (action: string, params?: Record<string, unknown>) => Promise<unknown>;

test.beforeEach(async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
  await page.goto("/?started");
  await page.waitForFunction(() => typeof (window as unknown as { __wsApi?: unknown }).__wsApi === "function");
});

async function api(page: import("@playwright/test").Page, action: string, params: Record<string, unknown> = {}) {
  return page.evaluate(
    ([a, p]) => (window as unknown as { __wsApi: WsApi }).__wsApi(a as string, p as Record<string, unknown>),
    [action, params] as const,
  );
}
async function dumpFs(page: import("@playwright/test").Page) {
  return page.evaluate(() =>
    (window as unknown as { __TAURI_INTERNALS__: { __dumpFs: () => { files: Record<string, string> } } })
      .__TAURI_INTERNALS__.__dumpFs().files,
  );
}

test("openWorkspace + getState + getTree reflect the real store", async ({ page }) => {
  const opened = (await api(page, "openWorkspace", { path: "/workspace" })) as { ok: boolean; rootPath: string };
  expect(opened.ok).toBe(true);
  expect(opened.rootPath).toBe("/workspace");
  const state = (await api(page, "getState")) as { rootPath: string; tabs: unknown[] };
  expect(state.rootPath).toBe("/workspace");
  const tree = (await api(page, "getTree")) as { tree: unknown[] };
  expect(Array.isArray(tree.tree)).toBe(true);
  expect(tree.tree.length).toBeGreaterThan(0);
});

test("createNote + setContent + saveActive persists via the API", async ({ page }) => {
  await api(page, "openWorkspace", { path: "/workspace" });
  const created = (await api(page, "createNote")) as { activeTabId: string };
  expect(created.activeTabId).toMatch(/Untitled\.md$/i);
  await api(page, "setContent", { tabId: created.activeTabId, content: "# Hi\n\napi-driven-body\n" });
  await api(page, "saveActive");
  const files = await dumpFs(page);
  const entry = Object.entries(files).find(([p]) => /Untitled\.md$/i.test(p));
  expect(entry?.[1]).toContain("api-driven-body");
});

test("createFile, getContent, rename, delete via the API", async ({ page }) => {
  await api(page, "openWorkspace", { path: "/workspace" });
  await api(page, "createFile", { parentPath: "/workspace", name: "api.md", template: "seed-body" });
  let files = await dumpFs(page);
  expect(Object.keys(files).some((p) => /\/workspace\/api\.md$/.test(p))).toBe(true);

  const content = (await api(page, "getContent", { tabId: "/workspace/api.md" })) as { content: string | null };
  expect(content.content).toContain("seed-body");

  await api(page, "rename", { path: "/workspace/api.md", nextName: "api-renamed.md" });
  files = await dumpFs(page);
  expect(Object.keys(files).some((p) => /api-renamed\.md$/.test(p))).toBe(true);
  expect(Object.keys(files).some((p) => /\/workspace\/api\.md$/.test(p))).toBe(false);

  await api(page, "delete", { path: "/workspace/api-renamed.md" });
  files = await dumpFs(page);
  expect(Object.keys(files).some((p) => /api-renamed\.md$/.test(p))).toBe(false);
});

test("setCaret updates the tab caret (UI-parity action)", async ({ page }) => {
  await api(page, "openWorkspace", { path: "/workspace" });
  await api(page, "openFile", { path: "/workspace/Welcome.md" });
  await api(page, "setCaret", { tabId: "/workspace/Welcome.md", position: 5 });
  const state = (await api(page, "getState")) as { tabs: Array<{ id: string; caretPosition: number }> };
  const tab = state.tabs.find((t) => t.id === "/workspace/Welcome.md");
  expect(tab?.caretPosition).toBe(5);
});

test("setContent without a content param is rejected (no 'undefined' written)", async ({ page }) => {
  await api(page, "openWorkspace", { path: "/workspace" });
  await api(page, "openFile", { path: "/workspace/Welcome.md" });
  const result = await api(page, "setContent", { tabId: "/workspace/Welcome.md" }).catch((e) => ({ thrown: String(e) }));
  expect(JSON.stringify(result)).toMatch(/Missing or invalid string param/i);
});

test("unknown action returns a clear error (no silent success)", async ({ page }) => {
  const result = await api(page, "totally-not-a-real-action").catch((e) => ({ thrown: String(e) }));
  // dispatchWorkspaceAction throws; page.evaluate surfaces it as a rejected promise.
  expect(JSON.stringify(result)).toMatch(/Unknown action/i);
});
