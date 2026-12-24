import { create } from "zustand";
import {
  createDirectory,
  deletePath,
  listWorkspaceTree,
  movePath,
  readTextFile,
  readTextFileWithEncoding,
  writeTextFile,
} from "../lib/fs-bridge";
import {
  applyLineEnding,
  defaultLineEnding,
  detectLineEnding,
  type LineEnding,
  type TextEncoding,
} from "../lib/encoding";
import {
  findSession,
  type NamedSession,
  parseSessions,
  removeSession as removeSessionFromList,
  renameSession as renameSessionInList,
  serializeSessions,
  upsertSession,
} from "../lib/namedSessions";

export interface WorkspaceOutlineItem {
  id: string;
  level: number;
  position: number;
  text: string;
}

export interface WorkspaceTreeNode {
  children?: WorkspaceTreeNode[];
  isDirectory: boolean;
  name: string;
  path: string;
}

/** A real entry on the Welcome "shelf": a file or workspace the user actually opened. */
export interface RecentFile {
  name: string;
  openedAt: number;
  path: string;
  root: string;
}

export type WorkspaceTabKind = "code" | "markdown" | "text";

export interface WorkspaceTab {
  caretPosition: number;
  content: string;
  dirty: boolean;
  /** Encoding detected on open (or chosen via the StatusBar); applied on save. */
  encoding: TextEncoding;
  id: string;
  kind: WorkspaceTabKind;
  lastSavedContent: string;
  /** Line-ending style detected on open (or chosen); applied on save. */
  lineEnding: LineEnding;
  name: string;
  outline: WorkspaceOutlineItem[];
  path: string;
}

interface PersistedWorkspaceSession {
  activePath: string | null;
  caretPositions: Record<string, number>;
  openPaths: string[];
  /** Per-file writing-goal targets, keyed by file path (survives tab close). */
  goals?: Record<string, number>;
}

interface WorkspaceState {
  activeTabId: string | null;
  error: string | null;
  /** Cross-file search overlay (Find in files, Ctrl+Shift+F). Additive. */
  findInFilesOpen: boolean;
  findReplaceOpen: boolean;
  /** Distraction-free writing: hides tree/outline/marginalia, centers the column. */
  focusMode: boolean;
  /** Per-file word-count goals, keyed by file path (persisted in session.json). */
  goals: Record<string, number>;
  initialized: boolean;
  loading: boolean;
  /** Re-openable named workspace snapshots from `.fluxslate/sessions.json`. */
  namedSessions: NamedSession[];
  quickOpenOpen: boolean;
  quickOpenQuery: string;
  rootPath: string | null;
  tabs: WorkspaceTab[];
  tree: WorkspaceTreeNode[];
  closeTab: (tabId: string) => Promise<void>;
  clearGoal: (path: string) => void;
  deleteNamedSession: (name: string) => Promise<void>;
  renameNamedSession: (oldName: string, newName: string) => Promise<void>;
  saveNamedSession: (name: string) => Promise<void>;
  setFocusMode: (on: boolean) => void;
  setGoal: (path: string, goal: number) => void;
  switchNamedSession: (name: string) => Promise<void>;
  toggleFocusMode: () => void;
  createFile: (parentPath: string, name: string, template?: string) => Promise<void>;
  createFolder: (parentPath: string, name: string) => Promise<void>;
  deleteEntry: (path: string) => Promise<void>;
  initialize: () => Promise<void>;
  openFile: (path: string, meta?: TabFileMeta) => Promise<void>;
  openWorkspace: (rootPath: string) => Promise<void>;
  refreshTree: () => Promise<void>;
  renameEntry: (path: string, nextName: string) => Promise<void>;
  saveActiveTab: () => Promise<void>;
  saveAllTabs: () => Promise<void>;
  setActiveTab: (tabId: string) => void;
  setError: (message: string | null) => void;
  setFindInFilesOpen: (open: boolean) => void;
  setFindReplaceOpen: (open: boolean) => void;
  setQuickOpenOpen: (open: boolean) => void;
  setQuickOpenQuery: (query: string) => void;
  setTabEncoding: (tabId: string, encoding: TextEncoding) => void;
  convertTabLineEnding: (tabId: string, lineEnding: LineEnding) => void;
  updateTabCaret: (tabId: string, position: number) => void;
  updateTabContent: (tabId: string, content: string) => void;
  updateTabOutline: (tabId: string, outline: WorkspaceOutlineItem[]) => void;
  moveEntry: (sourcePath: string, targetDirectoryPath: string) => Promise<void>;
}

const ROOT_STORAGE_KEY = "fluxslate.workspace.root";
const SESSION_FILE_NAME = ".fluxslate/session.json";
const SESSIONS_FILE_NAME = ".fluxslate/sessions.json";
const RECENT_FILES_KEY = "fluxslate.recentFiles";
const FOCUS_MODE_KEY = "fluxslate.focusMode";
const RECENT_FILES_LIMIT = 8;

/** Focus mode is app-level UI, persisted to localStorage in the fluxslate.* style. */
const readFocusMode = (): boolean => {
  try {
    return localStorage.getItem(FOCUS_MODE_KEY) === "1";
  } catch {
    return false;
  }
};

const writeFocusMode = (on: boolean) => {
  try {
    localStorage.setItem(FOCUS_MODE_KEY, on ? "1" : "0");
  } catch {
    /* non-persistent context */
  }
};

/**
 * Read the real, persisted recent-files list (most-recent first). This is the
 * single source of truth the Welcome shelf renders — no fabricated entries.
 */
export const readRecentFiles = (): RecentFile[] => {
  try {
    const raw = localStorage.getItem(RECENT_FILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is RecentFile =>
        !!entry &&
        typeof entry.path === "string" &&
        typeof entry.name === "string" &&
        typeof entry.root === "string" &&
        typeof entry.openedAt === "number",
    );
  } catch {
    return [];
  }
};

const recordRecentFile = (entry: { name: string; path: string; root: string }) => {
  try {
    const next = [
      { ...entry, openedAt: Date.now() },
      ...readRecentFiles().filter((existing) => existing.path !== entry.path),
    ].slice(0, RECENT_FILES_LIMIT);
    localStorage.setItem(RECENT_FILES_KEY, JSON.stringify(next));
  } catch {
    /* non-persistent context (e.g. SSR / private mode) */
  }
};

const normalizePath = (value: string) => value.replaceAll("\\", "/").replace(/\/+/g, "/");
const getNameFromPath = (path: string) => normalizePath(path).split("/").filter(Boolean).pop() ?? path;
const joinPath = (...parts: string[]) =>
  normalizePath(
    parts
      .filter(Boolean)
      .join("/")
      .replace(/\/+/g, "/"),
  );

const getParentPath = (path: string) => normalizePath(path).split("/").slice(0, -1).join("/") || path;

const isCodePath = (path: string) =>
  /\.(js|jsx|ts|tsx|json|py|rs|go|css|html|sql|ya?ml|sh|ps1|bash)$/i.test(path);

const getTabKind = (path: string): WorkspaceTabKind => {
  if (/\.(md|markdown|mdx)$/i.test(path)) return "markdown";
  if (isCodePath(path)) return "code";
  return "text";
};

const sessionFilePath = (rootPath: string) => joinPath(rootPath, SESSION_FILE_NAME);
const sessionsFilePath = (rootPath: string) => joinPath(rootPath, SESSIONS_FILE_NAME);

/** Read named sessions from `.fluxslate/sessions.json` (empty if absent/corrupt). */
const readNamedSessions = async (rootPath: string): Promise<NamedSession[]> => {
  try {
    return parseSessions(await readTextFile(sessionsFilePath(rootPath)));
  } catch {
    return [];
  }
};

const flattenFiles = (nodes: WorkspaceTreeNode[]): WorkspaceTreeNode[] =>
  nodes.flatMap((node) =>
    node.isDirectory ? flattenFiles(node.children ?? []) : [node],
  );

const readWorkspaceSession = async (rootPath: string): Promise<PersistedWorkspaceSession | null> => {
  try {
    const raw = await readTextFile(sessionFilePath(rootPath));
    return JSON.parse(raw) as PersistedWorkspaceSession;
  } catch {
    return null;
  }
};

let persistTimer: number | null = null;

const schedulePersist = (get: () => WorkspaceState) => {
  if (typeof window === "undefined") return;
  if (persistTimer !== null) {
    window.clearTimeout(persistTimer);
  }

  persistTimer = window.setTimeout(async () => {
    const state = get();
    if (!state.rootPath) return;

    const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId) ?? null;
    const payload: PersistedWorkspaceSession = {
      activePath: activeTab?.path ?? null,
      caretPositions: Object.fromEntries(state.tabs.map((tab) => [tab.path, tab.caretPosition])),
      openPaths: state.tabs.map((tab) => tab.path),
      // Goals persist for every file that has one, not just the open tabs.
      goals: state.goals,
    };

    localStorage.setItem(ROOT_STORAGE_KEY, state.rootPath);
    await writeTextFile(sessionFilePath(state.rootPath), JSON.stringify(payload, null, 2));
  }, 250);
};

// Internal workspace artifacts must never surface in the product UI. Hide
// dot-directories/dotfiles (e.g. `.fluxslate/`) and the workspace `session.json`
// from the RENDERED tree. This filters what the tree state exposes, so FileTree,
// Quick-open, outline, and search all derive from a clean, product-only view —
// while persistence keeps WRITING these files to disk untouched.
const isHiddenNode = (node: WorkspaceTreeNode): boolean =>
  node.name.startsWith(".") || node.name === "session.json";

const sortNodes = (nodes: WorkspaceTreeNode[]): WorkspaceTreeNode[] =>
  [...nodes]
    .filter((node) => !isHiddenNode(node))
    .map((node) => ({
      ...node,
      path: normalizePath(node.path),
      children: node.children ? sortNodes(node.children) : [],
    }))
    .sort((left, right) => {
      if (left.isDirectory !== right.isDirectory) {
        return left.isDirectory ? -1 : 1;
      }
      return left.name.localeCompare(right.name);
    });

/** Encoding/EOL facts learned when a file was read (or defaults for a new file). */
interface TabFileMeta {
  encoding: TextEncoding;
  /** null = no line break found in the content → platform default. */
  lineEnding: LineEnding | null;
}

const buildTab = (path: string, content: string, caretPosition = 0, meta?: TabFileMeta): WorkspaceTab => ({
  caretPosition,
  content,
  dirty: false,
  encoding: meta?.encoding ?? "utf-8",
  id: normalizePath(path),
  kind: getTabKind(path),
  lastSavedContent: content,
  lineEnding: meta?.lineEnding ?? defaultLineEnding(),
  name: getNameFromPath(path),
  outline: [],
  path: normalizePath(path),
});

/**
 * Load real tabs for a set of file paths (used by session restore + named-session
 * switching). Paths no longer present in the tree are skipped; each tab's caret
 * is restored from the snapshot. Reads through the confined fs bridge.
 */
const buildTabsForPaths = async (
  files: Set<string>,
  openPaths: string[],
  caretPositions: Record<string, number>,
): Promise<WorkspaceTab[]> => {
  const tabs: WorkspaceTab[] = [];
  for (const path of openPaths) {
    const normalizedPath = normalizePath(path);
    if (!files.has(normalizedPath)) continue;
    const { text, encoding } = await readTextFileWithEncoding(normalizedPath);
    tabs.push(
      buildTab(normalizedPath, text, caretPositions?.[normalizedPath] ?? 0, {
        encoding,
        lineEnding: detectLineEnding(text),
      }),
    );
  }
  return tabs;
};

const createUntitledName = (_rootPath: string, tree: WorkspaceTreeNode[], preferred = "Untitled.md") => {
  const existing = new Set(flattenFiles(tree).map((node) => node.name.toLowerCase()));
  if (!existing.has(preferred.toLowerCase())) {
    return preferred;
  }

  const dotIndex = preferred.lastIndexOf(".");
  const base = dotIndex === -1 ? preferred : preferred.slice(0, dotIndex);
  const extension = dotIndex === -1 ? "" : preferred.slice(dotIndex);
  let index = 2;
  while (existing.has(`${base} ${index}${extension}`.toLowerCase())) {
    index += 1;
  }
  return `${base} ${index}${extension}`;
};

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  activeTabId: null,
  error: null,
  findInFilesOpen: false,
  findReplaceOpen: false,
  focusMode: readFocusMode(),
  goals: {},
  initialized: false,
  loading: false,
  namedSessions: [],
  quickOpenOpen: false,
  quickOpenQuery: "",
  rootPath: null,
  tabs: [],
  tree: [],

  setError: (message) => set({ error: message }),
  setFindInFilesOpen: (open) => set({ findInFilesOpen: open }),
  setFindReplaceOpen: (open) => set({ findReplaceOpen: open }),
  setQuickOpenOpen: (open) => set({ quickOpenOpen: open }),
  setQuickOpenQuery: (query) => set({ quickOpenQuery: query }),
  setActiveTab: (tabId) => {
    set({ activeTabId: tabId });
    schedulePersist(get);
  },

  setFocusMode: (on) => {
    writeFocusMode(on);
    set({ focusMode: on });
  },

  toggleFocusMode: () => {
    const next = !get().focusMode;
    writeFocusMode(next);
    set({ focusMode: next });
  },

  setGoal: (path, goal) => {
    const normalized = normalizePath(path);
    set((state) => ({ goals: { ...state.goals, [normalized]: goal } }));
    schedulePersist(get);
  },

  clearGoal: (path) => {
    const normalized = normalizePath(path);
    set((state) => {
      const next = { ...state.goals };
      delete next[normalized];
      return { goals: next };
    });
    schedulePersist(get);
  },

  saveNamedSession: async (name) => {
    const trimmed = name.trim();
    const { rootPath, tabs, activeTabId, namedSessions } = get();
    if (!rootPath || !trimmed) return;
    const active = tabs.find((tab) => tab.id === activeTabId) ?? null;
    const snapshot: NamedSession = {
      name: trimmed,
      openPaths: tabs.map((tab) => tab.path),
      activePath: active?.path ?? null,
      caretPositions: Object.fromEntries(tabs.map((tab) => [tab.path, tab.caretPosition])),
      savedAt: Date.now(),
    };
    const next = upsertSession(namedSessions, snapshot);
    set({ namedSessions: next });
    await writeTextFile(sessionsFilePath(rootPath), serializeSessions(next));
  },

  switchNamedSession: async (name) => {
    const { rootPath, namedSessions, tabs, tree } = get();
    if (!rootPath) return;
    const session = findSession(namedSessions, name);
    if (!session) return;
    // Safe with dirty tabs: persist all unsaved work (the save-all pattern)
    // before swapping the open set, so switching never loses a change.
    if (tabs.some((tab) => tab.dirty)) {
      await get().saveAllTabs();
    }
    const files = new Set(flattenFiles(tree).map((node) => node.path));
    const nextTabs = await buildTabsForPaths(files, session.openPaths, session.caretPositions);
    const activeId =
      nextTabs.find((tab) => tab.path === normalizePath(session.activePath ?? ""))?.id ??
      nextTabs[0]?.id ??
      null;
    set({ activeTabId: activeId, findReplaceOpen: false, tabs: nextTabs });
    schedulePersist(get);
  },

  renameNamedSession: async (oldName, newName) => {
    const { rootPath, namedSessions } = get();
    if (!rootPath) return;
    const next = renameSessionInList(namedSessions, oldName, newName);
    if (next === namedSessions) return; // no-op (empty/collision)
    set({ namedSessions: next });
    await writeTextFile(sessionsFilePath(rootPath), serializeSessions(next));
  },

  deleteNamedSession: async (name) => {
    const { rootPath, namedSessions } = get();
    if (!rootPath) return;
    const next = removeSessionFromList(namedSessions, name);
    set({ namedSessions: next });
    await writeTextFile(sessionsFilePath(rootPath), serializeSessions(next));
  },

  updateTabContent: (tabId, content) => {
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.id === tabId
          ? {
              ...tab,
              content,
              dirty: content !== tab.lastSavedContent,
            }
          : tab,
      ),
    }));
  },

  updateTabCaret: (tabId, position) => {
    set((state) => ({
      tabs: state.tabs.map((tab) => (tab.id === tabId ? { ...tab, caretPosition: position } : tab)),
    }));
    schedulePersist(get);
  },

  updateTabOutline: (tabId, outline) => {
    set((state) => ({
      tabs: state.tabs.map((tab) => (tab.id === tabId ? { ...tab, outline } : tab)),
    }));
  },

  // Choosing an encoding only changes how the NEXT save writes bytes — the
  // content itself is unchanged, so the tab is not marked dirty.
  setTabEncoding: (tabId, encoding) => {
    set((state) => ({
      tabs: state.tabs.map((tab) => (tab.id === tabId ? { ...tab, encoding } : tab)),
    }));
  },

  // Converting line endings rewrites the file on the next save, so the tab
  // becomes dirty even though the visible text is identical.
  convertTabLineEnding: (tabId, lineEnding) => {
    set((state) => ({
      tabs: state.tabs.map((tab) => (tab.id === tabId ? { ...tab, lineEnding, dirty: true } : tab)),
    }));
  },

  initialize: async () => {
    const rootPath = localStorage.getItem(ROOT_STORAGE_KEY);
    if (!rootPath) {
      set({ initialized: true });
      return;
    }

    await get().openWorkspace(rootPath);
  },

  openWorkspace: async (rootPath) => {
    const previousState = get();
    const normalizedRoot = normalizePath(rootPath);
    set({
      activeTabId: null,
      error: null,
      findInFilesOpen: false,
      findReplaceOpen: false,
      goals: {},
      loading: true,
      namedSessions: [],
      quickOpenOpen: false,
      quickOpenQuery: "",
      rootPath: normalizedRoot,
      tabs: [],
    });

    try {
      const tree = sortNodes(await listWorkspaceTree(normalizedRoot));
      const session = await readWorkspaceSession(normalizedRoot);
      const namedSessions = await readNamedSessions(normalizedRoot);
      const files = new Set(flattenFiles(tree).map((node) => node.path));
      const openPaths = (session?.openPaths ?? []).filter((path) => files.has(normalizePath(path)));
      const tabs: WorkspaceTab[] = [];

      for (const path of openPaths) {
        const normalizedPath = normalizePath(path);
        const { text, encoding } = await readTextFileWithEncoding(normalizedPath);
        tabs.push(
          buildTab(normalizedPath, text, session?.caretPositions?.[normalizedPath] ?? 0, {
            encoding,
            lineEnding: detectLineEnding(text),
          }),
        );
      }

      const activePath =
        tabs.find((tab) => tab.path === normalizePath(session?.activePath ?? ""))?.id ?? tabs[0]?.id ?? null;

      set({
        activeTabId: activePath,
        goals: session?.goals ?? {},
        initialized: true,
        loading: false,
        namedSessions,
        rootPath: normalizedRoot,
        tabs,
        tree,
      });
      try {
        localStorage.setItem(ROOT_STORAGE_KEY, normalizedRoot);
      } catch {
        /* non-persistent context */
      }
      recordRecentFile({
        name: getNameFromPath(normalizedRoot),
        path: normalizedRoot,
        root: normalizedRoot,
      });
      schedulePersist(get);
    } catch (error) {
      set({
        ...previousState,
        error: error instanceof Error ? error.message : String(error),
        initialized: true,
        loading: false,
      });
    }
  },

  refreshTree: async () => {
    const rootPath = get().rootPath;
    if (!rootPath) return;
    const tree = sortNodes(await listWorkspaceTree(rootPath));
    set({ tree });
  },

  openFile: async (path, meta) => {
    const normalizedPath = normalizePath(path);
    recordRecentFile({
      name: getNameFromPath(normalizedPath),
      path: normalizedPath,
      root: get().rootPath ?? getParentPath(normalizedPath),
    });
    const existing = get().tabs.find((tab) => tab.path === normalizedPath);
    if (existing) {
      set({ activeTabId: existing.id });
      schedulePersist(get);
      return;
    }

    const detected = await readTextFileWithEncoding(normalizedPath);
    const nextTab = buildTab(normalizedPath, detected.text, 0, meta ?? {
      encoding: detected.encoding,
      lineEnding: detectLineEnding(detected.text),
    });
    set((state) => ({
      activeTabId: nextTab.id,
      tabs: [...state.tabs, nextTab],
    }));
    schedulePersist(get);
  },

  closeTab: async (tabId) => {
    set((state) => {
      const nextTabs = state.tabs.filter((tab) => tab.id !== tabId);
      const nextActiveId =
        state.activeTabId === tabId ? nextTabs[Math.max(0, nextTabs.length - 1)]?.id ?? null : state.activeTabId;
      return {
        activeTabId: nextActiveId,
        tabs: nextTabs,
      };
    });
    schedulePersist(get);
  },

  saveActiveTab: async () => {
    const state = get();
    const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
    if (!activeTab) return;
    // The tab's chosen line-ending style + encoding are applied at the write
    // boundary, so the in-memory content stays untouched.
    await writeTextFile(
      activeTab.path,
      applyLineEnding(activeTab.content, activeTab.lineEnding),
      activeTab.encoding,
    );
    set((current) => ({
      tabs: current.tabs.map((tab) =>
        tab.id === activeTab.id
          ? {
              ...tab,
              dirty: false,
              lastSavedContent: tab.content,
            }
          : tab,
      ),
    }));
    await get().refreshTree();
    schedulePersist(get);
  },

  saveAllTabs: async () => {
    const { tabs } = get();
    for (const tab of tabs.filter((item) => item.dirty)) {
      await writeTextFile(tab.path, applyLineEnding(tab.content, tab.lineEnding), tab.encoding);
    }

    set((state) => ({
      tabs: state.tabs.map((tab) => ({
        ...tab,
        dirty: false,
        lastSavedContent: tab.content,
      })),
    }));
    await get().refreshTree();
    schedulePersist(get);
  },

  createFile: async (parentPath, name, template = "") => {
    const target = normalizePath(joinPath(parentPath, name));
    await writeTextFile(target, template);
    await get().refreshTree();
    // A brand-new file starts at UTF-8 + the platform default line endings,
    // not whatever the (usually LF-only) template happened to contain.
    await get().openFile(target, { encoding: "utf-8", lineEnding: defaultLineEnding() });
  },

  createFolder: async (parentPath, name) => {
    await createDirectory(joinPath(parentPath, name));
    await get().refreshTree();
  },

  renameEntry: async (path, nextName) => {
    const normalizedPath = normalizePath(path);
    const nextPath = joinPath(getParentPath(normalizedPath), nextName);
    await movePath(normalizedPath, nextPath);
    await get().refreshTree();
    set((state) => ({
      activeTabId: state.activeTabId === normalizedPath ? nextPath : state.activeTabId,
      tabs: state.tabs.map((tab) =>
        tab.path === normalizedPath
          ? {
              ...tab,
              id: nextPath,
              name: nextName,
              path: nextPath,
            }
          : tab,
      ),
    }));
    schedulePersist(get);
  },

  moveEntry: async (sourcePath, targetDirectoryPath) => {
    const normalizedSource = normalizePath(sourcePath);
    const nextPath = joinPath(targetDirectoryPath, getNameFromPath(normalizedSource));
    await movePath(normalizedSource, nextPath);
    await get().refreshTree();
    set((state) => ({
      activeTabId: state.activeTabId === normalizedSource ? nextPath : state.activeTabId,
      tabs: state.tabs.map((tab) =>
        tab.path === normalizedSource
          ? {
              ...tab,
              id: nextPath,
              path: nextPath,
            }
          : tab,
      ),
    }));
    schedulePersist(get);
  },

  deleteEntry: async (path) => {
    const normalizedPath = normalizePath(path);
    await deletePath(normalizedPath);
    await get().refreshTree();
    set((state) => {
      const nextTabs = state.tabs.filter((tab) => !tab.path.startsWith(normalizedPath));
      const nextActiveId =
        state.activeTabId && nextTabs.some((tab) => tab.id === state.activeTabId)
          ? state.activeTabId
          : nextTabs[0]?.id ?? null;
      return {
        activeTabId: nextActiveId,
        tabs: nextTabs,
      };
    });
    schedulePersist(get);
  },
}));

export const createDefaultNote = async () => {
  const state = useWorkspaceStore.getState();
  if (!state.rootPath) return;
  const fileName = createUntitledName(state.rootPath, state.tree, "Untitled.md");
  await state.createFile(state.rootPath, fileName, "# Untitled\n\n");
};
