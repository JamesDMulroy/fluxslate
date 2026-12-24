import { createDefaultNote, useWorkspaceStore } from "../store/workspaceSlice";
import { listen, invoke } from "../lib/safeTauri";

export const WORKSPACE_API_ACTIONS = [
  "getState",
  "getTree",
  "getContent",
  "openWorkspace",
  "refreshTree",
  "openFile",
  "createNote",
  "createFile",
  "createFolder",
  "saveActive",
  "saveAll",
  "setContent",
  "setCaret",
  "setOutline",
  "closeTab",
  "setActiveTab",
  "rename",
  "move",
  "delete",
  "setFindReplaceOpen",
  "setQuickOpenOpen",
  "setQuickOpenQuery",
];

// Require a string param; throw a clear error instead of silently coercing
// `undefined` -> "undefined" (which would write/rename to garbage).
function reqStr(params: Record<string, unknown>, key: string): string {
  const v = params[key];
  if (typeof v !== "string") throw new Error(`Missing or invalid string param: ${key}`);
  return v;
}

export async function dispatchWorkspaceAction(action: string, params: Record<string, unknown> = {}): Promise<unknown> {
  const s = useWorkspaceStore.getState();
  switch (action) {
    case "getState":
      return { rootPath: s.rootPath, activeTabId: s.activeTabId, initialized: s.initialized, loading: s.loading, error: s.error, findReplaceOpen: s.findReplaceOpen, quickOpenOpen: s.quickOpenOpen, tabs: s.tabs.map(t => ({ id: t.id, name: t.name, path: t.path, kind: t.kind, dirty: t.dirty, caretPosition: t.caretPosition, contentLength: t.content.length })) };
    case "getTree":
      return { tree: s.tree };
    case "getContent": {
      const id = (typeof params.tabId === "string" ? params.tabId : null) ?? s.activeTabId;
      const tab = s.tabs.find(t => t.id === id);
      return { id: tab?.id ?? null, content: tab?.content ?? null };
    }
    case "openWorkspace":
      await s.openWorkspace(reqStr(params, "path"));
      return { ok: true, rootPath: useWorkspaceStore.getState().rootPath };
    case "refreshTree":
      await s.refreshTree();
      return { ok: true };
    case "openFile":
      await s.openFile(reqStr(params, "path"));
      return { ok: true, activeTabId: useWorkspaceStore.getState().activeTabId };
    case "createNote":
      await createDefaultNote();
      return { ok: true, activeTabId: useWorkspaceStore.getState().activeTabId };
    case "createFile":
      await s.createFile(reqStr(params, "parentPath"), reqStr(params, "name"), params.template === undefined ? undefined : String(params.template));
      return { ok: true };
    case "createFolder":
      await s.createFolder(reqStr(params, "parentPath"), reqStr(params, "name"));
      return { ok: true };
    case "saveActive":
      await s.saveActiveTab();
      return { ok: true };
    case "saveAll":
      await s.saveAllTabs();
      return { ok: true };
    case "setContent":
      s.updateTabContent(reqStr(params, "tabId"), reqStr(params, "content"));
      return { ok: true };
    case "setCaret":
      s.updateTabCaret(reqStr(params, "tabId"), Number(params.position) || 0);
      return { ok: true };
    case "setOutline":
      s.updateTabOutline(reqStr(params, "tabId"), Array.isArray(params.outline) ? params.outline : []);
      return { ok: true };
    case "closeTab":
      await s.closeTab(reqStr(params, "tabId"));
      return { ok: true };
    case "setActiveTab":
      s.setActiveTab(reqStr(params, "tabId"));
      return { ok: true };
    case "rename":
      await s.renameEntry(reqStr(params, "path"), reqStr(params, "nextName"));
      return { ok: true };
    case "move":
      await s.moveEntry(reqStr(params, "sourcePath"), reqStr(params, "targetDirectoryPath"));
      return { ok: true };
    case "delete":
      await s.deleteEntry(reqStr(params, "path"));
      return { ok: true };
    case "setFindReplaceOpen":
      s.setFindReplaceOpen(Boolean(params.open));
      return { ok: true };
    case "setQuickOpenOpen":
      s.setQuickOpenOpen(Boolean(params.open));
      return { ok: true };
    case "setQuickOpenQuery":
      s.setQuickOpenQuery(String(params.query ?? ""));
      return { ok: true };
    default:
      throw new Error("Unknown action: " + action);
  }
}

export async function initWorkspaceApiBridge(): Promise<() => void> {
  // Dev-only debugging/testing hook; not present in production bundles.
  if (typeof window !== "undefined" && import.meta.env.DEV) {
    (window as unknown as { __wsApi?: unknown }).__wsApi = dispatchWorkspaceAction;
  }
  const unlisten = await listen("api-request", async (event) => {
    const { request_id, action, params } = (event as { payload: { request_id: string; action: string; params: Record<string, unknown> } }).payload;
    try {
      const result = await dispatchWorkspaceAction(action, params ?? {});
      await invoke("api_respond", { requestId: request_id, result: result ?? { ok: true } });
    } catch (err) {
      await invoke("api_respond", { requestId: request_id, result: { error: err instanceof Error ? err.message : String(err) } });
    }
  });
  return unlisten;
}
