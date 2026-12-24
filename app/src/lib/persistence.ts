import { load } from "./appState";
import type { Tab, Settings, MacroDefinition, WorkspaceProfile, FolderItem, TagDefinition } from "../types";
import { DEFAULT_SETTINGS } from "../types";

const STORE_FILE = "fluxslate-state.json";

interface PersistedState {
  tabs: Tab[];
  activeTabId: string | null;
  settings: Settings;
  recentFiles: string[];
  closedTabs: Tab[];
  folders: FolderItem[];
  tagDefinitions: TagDefinition[];
  projectRoot: string | null;
  projectExpandedPaths: string[];
  macros: MacroDefinition[];
  workspaceProfiles: WorkspaceProfile[];
}

let storeInstance: Awaited<ReturnType<typeof load>> | null = null;

async function getStore() {
  if (!storeInstance) {
    storeInstance = await load(STORE_FILE);
  }
  return storeInstance;
}

const LS_KEY = "fluxslate-localstorage-backup";

export function settingsFromStored(stored: unknown): Settings {
  const settings: Settings = { ...DEFAULT_SETTINGS };
  if (stored === null || typeof stored !== "object" || Array.isArray(stored)) {
    return settings;
  }
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
    if (Object.prototype.hasOwnProperty.call(stored, key)) {
      settings[key] = (stored as Partial<Settings>)[key] as never;
    }
  }
  return settings;
}

function loadFromLocalStorage(): PersistedState | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<PersistedState>;
    if (!data.tabs || data.tabs.length === 0) return null;
    return {
      tabs: data.tabs,
      activeTabId: data.activeTabId ?? null,
      settings: settingsFromStored(data.settings),
      recentFiles: data.recentFiles ?? [],
      closedTabs: data.closedTabs ?? [],
      folders: data.folders ?? [],
      tagDefinitions: data.tagDefinitions ?? [],
      projectRoot: data.projectRoot ?? null,
      projectExpandedPaths: data.projectExpandedPaths ?? [],
      macros: data.macros ?? [],
      workspaceProfiles: data.workspaceProfiles ?? [],
    };
  } catch {
    return null;
  }
}

export async function loadPersistedState(): Promise<PersistedState> {
  try {
    const store = await getStore();
    const tabs = (await store.get<Tab[]>("tabs")) ?? [];
    const activeTabId = (await store.get<string | null>("activeTabId")) ?? null;
    const settings = settingsFromStored(await store.get<unknown>("settings"));
    const recentFiles = (await store.get<string[]>("recentFiles")) ?? [];
    const closedTabs = (await store.get<Tab[]>("closedTabs")) ?? [];
    const folders = (await store.get<FolderItem[]>("folders")) ?? [];
    const tagDefinitions = (await store.get<TagDefinition[]>("tagDefinitions")) ?? [];
    const projectRoot = (await store.get<string | null>("projectRoot")) ?? null;
    const projectExpandedPaths = (await store.get<string[]>("projectExpandedPaths")) ?? [];
    const macros = (await store.get<MacroDefinition[]>("macros")) ?? [];
    const workspaceProfiles = (await store.get<WorkspaceProfile[]>("workspaceProfiles")) ?? [];
    // If Tauri store is empty, try localStorage backup
    if (tabs.length === 0) {
      const lsFallback = loadFromLocalStorage();
      if (lsFallback) return lsFallback;
    }
    return { tabs, activeTabId, settings, recentFiles, closedTabs, folders, tagDefinitions, projectRoot, projectExpandedPaths, macros, workspaceProfiles };
  } catch {
    // Tauri store failed — try localStorage backup
    const lsFallback = loadFromLocalStorage();
    if (lsFallback) return lsFallback;
    return {
      tabs: [],
      activeTabId: null,
      settings: DEFAULT_SETTINGS,
      recentFiles: [],
      closedTabs: [],
      folders: [],
      tagDefinitions: [],
      projectRoot: null,
      projectExpandedPaths: [],
      macros: [],
      workspaceProfiles: [],
    };
  }
}

/** A tab as stored: file-backed tabs leave out the text that is on disk. */
export type StoredTab = Tab & { contentOnDisk?: boolean; savedOnDisk?: boolean };

/**
 * Clean file tab: no content, no savedContent (both reloaded from disk on restore).
 * Dirty file tab: content kept, savedContent left out (re-read from disk).
 * Untitled tab: stored whole, so unsaved work is never lost.
 */
export function slimTab(tab: Tab): StoredTab {
  if (!tab.filePath) return tab;
  if (tab.content === tab.savedContent) return { ...tab, content: "", savedContent: "", contentOnDisk: true };
  return { ...tab, savedContent: "", savedOnDisk: true };
}

let onPersistRefused: (() => void) | null = null;
/** The app registers this to tell the user when the store refuses a write as too large. */
export function setPersistRefusedHandler(handler: (() => void) | null) {
  onPersistRefused = handler;
}

function handlePersistError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes("MiB")) onPersistRefused?.();
}

export async function persistTabs(tabs: Tab[], activeTabId: string | null) {
  try {
    const store = await getStore();
    await store.set("tabs", tabs.map(slimTab));
    await store.set("activeTabId", activeTabId);
  } catch (error) {
    handlePersistError(error);
  }
}

export async function persistSettings(settings: Settings) {
  try {
    const store = await getStore();
    await store.set("settings", settings);
  } catch {
    // Non-fatal
  }
}

export async function persistRecentFiles(files: string[]) {
  try {
    const store = await getStore();
    await store.set("recentFiles", files.slice(0, 20));
  } catch {
    // Non-fatal
  }
}

export async function persistClosedTabs(tabs: Tab[]) {
  try {
    const store = await getStore();
    await store.set("closedTabs", tabs.slice(0, 10).map(slimTab));
  } catch (error) {
    handlePersistError(error);
  }
}

export async function persistOrganizationState(folders: FolderItem[], tagDefinitions: TagDefinition[]) {
  try {
    const store = await getStore();
    await store.set("folders", folders);
    await store.set("tagDefinitions", tagDefinitions);
  } catch {
    // Non-fatal
  }
}

export async function persistProjectState(projectRoot: string | null, projectExpandedPaths: string[]) {
  try {
    const store = await getStore();
    await store.set("projectRoot", projectRoot);
    await store.set("projectExpandedPaths", projectExpandedPaths);
  } catch {
    // Non-fatal
  }
}

export async function persistAutomationState(macros: MacroDefinition[], workspaceProfiles: WorkspaceProfile[]) {
  try {
    const store = await getStore();
    await store.set("macros", macros);
    await store.set("workspaceProfiles", workspaceProfiles);
  } catch {
    // Non-fatal
  }
}
