import { create } from "zustand";
import { invoke } from "../lib/safeTauri";
import { readTextFile, writeTextFile } from "../lib/fs-bridge";
import type {
  Tab,
  Settings,
  Language,
  FluxSlateDocument,
  DocumentTemplate,
  DocMode,
  Comment,
  NotebookState,
  MacroDefinition,
  MacroActionStep,
  WorkspaceProfile,
  FolderItem,
  TagDefinition,
} from "../types";
import { DEFAULT_SETTINGS, BUILT_IN_TEMPLATES } from "../types";
import { normalizeHydratedSettings } from "../lib/settingsHydration";
import {
  detectLanguage,
  getDialogFilters,
  filenameFromPath,
  getFileExtension,
  isAnyFluxDocumentPath,
  isDocxPath,
  isLegacyFluxDocumentPath,
} from "../lib/fileTypes";
import {
  persistTabs,
  persistSettings,
  persistRecentFiles,
  persistClosedTabs,
  persistAutomationState,
  persistOrganizationState,
  persistProjectState,
  loadPersistedState,
  setPersistRefusedHandler,
} from "../lib/persistence";
import type { StoredTab } from "../lib/persistence";
import { buildBacklinkIndex } from "../lib/wikiLinks";
import type { SpellError } from "../lib/spellCheck";
import { getSpellChecker } from "../lib/spellCheck";
import {
  detectSystemLocale,
  getAvailableDictionaryCodes,
  getDictionaryWords,
  getLocaleDirection,
} from "../lib/localization";
import { collectFolderIds } from "../lib/organization";

let nextId = 1;
function genId() {
  return `tab-${nextId++}-${Date.now()}`;
}

function genAutomationId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function syncSpellCheckerLanguage(settings: Settings) {
  const checker = getSpellChecker();
  checker.setSupplementalWords(getDictionaryWords(settings.spellCheckLanguage));
}

function normalizeTextDirection(direction: Tab["textDirection"] | undefined, documentLanguage?: string): "ltr" | "rtl" | "auto" {
  if (direction && direction !== "auto") return direction;
  return getLocaleDirection(documentLanguage ?? "en-US");
}

function buildTagPath(tagId: string, tagDefinitions: TagDefinition[]): string | null {
  const byId = new Map(tagDefinitions.map((item) => [item.id, item]));
  const parts: string[] = [];
  let current = byId.get(tagId);
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    parts.unshift(current.name);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return parts.length > 0 ? parts.join("/") : null;
}

/** Detect UTF-8 BOM and line ending style on a freshly-loaded file. */
function detectEncodingMetadata(raw: string): { content: string; hasBom: boolean; lineEnding: "crlf" | "lf" } {
  const hasBom = raw.charCodeAt(0) === 0xfeff;
  const stripped = hasBom ? raw.slice(1) : raw;
  // First occurrence wins. Majority-voting would be nicer but almost all
  // real files use a single style consistently.
  const lineEnding: "crlf" | "lf" = stripped.includes("\r\n") ? "crlf" : "lf";
  // Normalize to LF in the editor buffer; we re-apply on save.
  const content = lineEnding === "crlf" ? stripped.replace(/\r\n/g, "\n") : stripped;
  return { content, hasBom, lineEnding };
}

/** Re-apply BOM and line ending style before writing to disk. */
function applyEncodingMetadata(content: string, tab: Pick<Tab, "hasBom" | "lineEnding">): string {
  let out = content;
  if (tab.lineEnding === "crlf") {
    // Normalize any stray CRs first to avoid producing CRCRLF.
    out = out.replace(/\r\n/g, "\n").replace(/\n/g, "\r\n");
  }
  if (tab.hasBom) {
    out = "\ufeff" + out;
  }
  return out;
}

function createTab(overrides?: Partial<Tab>, settings?: Settings): Tab {
  const lang = overrides?.language ?? "fluxslate";
  const isRich = lang === "fluxslate";
  const docMode: DocMode = overrides?.docMode ?? "note";
  return {
    id: genId(),
    title: docMode === "doc" ? "Untitled Doc" : "Untitled Note",
    filePath: null,
    content: "",
    savedContent: "",
    language: "fluxslate",
    cursorLine: 1,
    cursorCol: 1,
    docMode,
    documentLanguage: settings?.spellCheckLanguage ?? "en-US",
    textDirection: settings ? normalizeTextDirection("auto", settings.spellCheckLanguage) : "ltr",
    // Per-tab rich text settings: snapshot current defaults at creation time
    ...(isRich && settings
      ? {
          noteFontFamily: settings.noteFontFamily,
          noteFontSize: settings.noteFontSize,
          lineHeight: settings.lineHeight,
          paragraphSpacing: settings.paragraphSpacing,
          pageWidth: settings.pageWidth,
          pagePaddingX: settings.pagePaddingX,
          pagePaddingY: settings.pagePaddingY,
          firstLineIndent: settings.firstLineIndent,
          // Doc mode gets page size + margins
          ...(docMode === "doc"
            ? {
                pageSize: settings.defaultPageSize,
                marginTop: settings.defaultMarginTop,
                marginBottom: settings.defaultMarginBottom,
                marginLeft: settings.defaultMarginLeft,
                marginRight: settings.defaultMarginRight,
              }
            : {}),
        }
      : {}),
    ...overrides,
  };
}

/** Read a file from disk the way Open does (docx, encodings, .fxd); returns the tab fields it determines. Throws if refused or missing. */
async function readDiskTab(path: string): Promise<Partial<Tab> & { content: string }> {
  // Handle .docx files — read binary, convert to text
  if (isDocxPath(path)) {
    const { docxToText } = await import("../lib/docxUtils");
    const bytes = await invoke<number[]>("fs_read_file_bytes", { path });
    const text = await docxToText(new Uint8Array(bytes).buffer);
    return { content: text, language: "plaintext" };
  }

  const rawFileContent = await readTextFile(path);
  // Detect BOM and line endings from the raw bytes-as-string so we can
  // round-trip them on save. Editor buffer always uses LF internally.
  const { content: rawContent, hasBom, lineEnding } = detectEncodingMetadata(rawFileContent);
  const lang = detectLanguage(path);
  let finalContent = rawContent;
  let finalLang = lang;

  // Handle FluxSlate native document formats (.fxd primary, .fpd legacy)
  let fpdMeta: Partial<Tab> = {};
  if (lang === "fluxslate") {
    try {
      const doc: FluxSlateDocument = JSON.parse(rawContent);
      if (doc.format === "rich" && typeof doc.content === "object") {
        finalContent = JSON.stringify(doc.content);
      } else if (typeof doc.content === "string") {
        finalContent = doc.content;
      }
      finalLang = "fluxslate";
      // Restore doc mode + page settings + typography from file
      fpdMeta = {
        docMode: doc.docMode ?? "note",
        pageSize: doc.pageSize,
        marginTop: doc.margins?.top,
        marginBottom: doc.margins?.bottom,
        marginLeft: doc.margins?.left,
        marginRight: doc.margins?.right,
        headerText: doc.headerFooter?.headerText,
        footerText: doc.headerFooter?.footerText,
        headerAlign: doc.headerFooter?.headerAlign as "left" | "center" | "right" | undefined,
        footerAlign: doc.headerFooter?.footerAlign as "left" | "center" | "right" | undefined,
        // Typography: restore per-document settings if present in the file
        ...(doc.typography ? {
          noteFontFamily: doc.typography.noteFontFamily,
          noteFontSize: doc.typography.noteFontSize,
          lineHeight: doc.typography.lineHeight,
          paragraphSpacing: doc.typography.paragraphSpacing,
          pageWidth: doc.typography.pageWidth,
          pagePaddingX: doc.typography.pagePaddingX,
          pagePaddingY: doc.typography.pagePaddingY,
          firstLineIndent: doc.typography.firstLineIndent,
        } : {}),
      };
    } catch {
      finalContent = rawContent;
      finalLang = "json";
    }
  }
  return { content: finalContent, language: finalLang, hasBom, lineEnding, ...fpdMeta };
}

/**
 * Fill in the text that was not stored for file-backed tabs (see slimTab). A clean tab gets
 * content and savedContent from disk; a dirty tab keeps its content and gets savedContent.
 * A file that cannot be read leaves the tab as stored and reports the first message.
 */
async function restoreTabText(tabs: Tab[]): Promise<{ tabs: Tab[]; error: string | null }> {
  let error: string | null = null;
  const out: Tab[] = [];
  for (const stored of tabs as StoredTab[]) {
    const { contentOnDisk, savedOnDisk, ...tab } = stored;
    if (!(contentOnDisk || savedOnDisk) || !tab.filePath) {
      out.push(tab);
      continue;
    }
    try {
      const disk = await readDiskTab(tab.filePath);
      out.push({
        ...tab,
        ...(contentOnDisk ? { content: disk.content } : {}),
        savedContent: disk.content,
        hasBom: disk.hasBom ?? tab.hasBom,
        lineEnding: disk.lineEnding ?? tab.lineEnding,
      });
    } catch (e) {
      error = error ?? (e instanceof Error ? e.message : String(e));
      out.push(tab);
    }
  }
  return { tabs: out, error };
}

let persistRefusedShown = false;
setPersistRefusedHandler(() => {
  if (persistRefusedShown) return;
  persistRefusedShown = true;
  useAppStore.setState({
    fileNotice: { message: "Too much unsaved text to remember across restarts; save your documents.", action: "info" },
  });
});

export interface FormatWarning {
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export interface FileNotice {
  message: string;
  action: "open-file" | "save-as" | "info";
}

interface AppState {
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
  isMacroRecording: boolean;
  macroPlaybackRunning: boolean;
  currentMacroName: string;
  currentMacroSteps: MacroActionStep[];
  showSettings: boolean;
  showHelp: boolean;
  showAIAssistant: boolean;
  initialized: boolean;
  formatWarning: FormatWarning | null;
  fileNotice: FileNotice | null;
  init: (opts?: { restoreTabs?: boolean }) => Promise<void>;
  newTab: (lang?: Language) => void;
  newDoc: () => void;
  newCodeTab: (lang?: Language) => void;
  newDatabase: () => void;
  newWiki: () => void;
  openFile: () => Promise<void>;
  openFilePath: (path: string) => Promise<void>;
  saveFile: (tabId?: string) => Promise<void>;
  saveFileAs: (tabId?: string) => Promise<void>;
  closeTab: (tabId: string) => void;
  restoreClosedTab: () => void;
  setActiveTab: (tabId: string) => void;
  renameTab: (tabId: string, title: string) => void;
  updateContent: (tabId: string, content: string) => void;
  updateNotebook: (tabId: string, notebook: NotebookState | undefined) => void;
  updateCursor: (tabId: string, line: number, col: number) => void;
  openProjectFolder: () => Promise<void>;
  setProjectRoot: (path: string | null) => void;
  toggleProjectPathExpanded: (path: string) => void;
  startMacroRecording: (name: string) => void;
  stopMacroRecording: (save: boolean) => void;
  playMacro: (id: string) => Promise<void>;
  deleteMacro: (id: string) => void;
  saveWorkspaceProfile: (name: string) => void;
  loadWorkspaceProfile: (id: string) => void;
  deleteWorkspaceProfile: (id: string) => void;
  setLanguage: (tabId: string, lang: Language) => void;
  updateDocSettings: (tabId: string, patch: Partial<Tab>) => void;
  applyDocSettingsToAllTabs: () => void;
  saveDocAsDefault: () => void;
  saveDocAsTemplate: (name: string) => void;
  deleteTemplate: (id: string) => void;
  applyTemplate: (tabId: string, templateId: string) => void;
  closeOtherTabs: (tabId: string) => void;
  closeAllTabs: () => void;
  duplicateTab: (tabId: string) => void;
  moveTab: (fromIndex: number, toIndex: number) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  toggleSettings: () => void;
  toggleHelp: () => void;
  toggleAIAssistant: () => void;
  dismissFormatWarning: () => void;
  isReadingAloud: boolean;
  readAloud: (text: string) => void;
  stopReadAloud: () => void;
  showCommentsSidebar: boolean;
  showTemplatePicker: boolean;
  toggleCommentsSidebar: () => void;
  toggleTemplatePicker: () => void;
  createFolder: (name: string, parentId?: string | null) => string | null;
  deleteFolder: (folderId: string) => void;
  renameFolder: (folderId: string, name: string) => void;
  moveFolder: (folderId: string, newParentId: string | null) => void;
  moveDocumentToFolder: (tabId: string, folderId: string | null) => void;
  toggleArchiveTab: (tabId: string) => void;
  createTagDefinition: (name: string, parentId?: string | null, icon?: string) => string | null;
  deleteTagDefinition: (tagId: string) => void;
  renameTagDefinition: (tagId: string, name: string) => void;
  addTagToDocument: (tabId: string, tagId: string) => void;
  removeTagFromDocument: (tabId: string, tagId: string) => void;
  setLocale: (locale: string) => void;
  setSpellCheckLanguage: (language: string) => void;
  setGrammarCheckLanguage: (language: string) => void;
  setDocumentLanguage: (tabId: string, language: string) => void;
  setTextDirection: (tabId: string, direction: "ltr" | "rtl" | "auto") => void;
  downloadDictionary: (language: string) => Promise<void>;
  addComment: (tabId: string, comment: Comment) => void;
  resolveComment: (tabId: string, commentId: string) => void;
  deleteComment: (tabId: string, commentId: string) => void;
  addCommentReply: (tabId: string, commentId: string, reply: import("../types").CommentReply) => void;
  focusedCommentId: string | null;
  setFocusedCommentId: (id: string | null) => void;
  toggleSuggestingMode: (tabId?: string) => void;
  showSuggestingPanel: boolean;
  toggleSuggestingPanel: () => void;
  showCommandPalette: boolean;
  toggleCommandPalette: () => void;
  showOutlinePanel: boolean;
  toggleOutlinePanel: () => void;
  showFindReplace: boolean;
  toggleFindReplace: () => void;
  togglePin: (tabId: string) => void;
  toggleStar: (tabId: string) => void;
  showDocumentBrowser: boolean;
  toggleDocumentBrowser: () => void;
  showRelatedDocuments: boolean;
  toggleRelatedDocuments: () => void;
  showPublishPanel: boolean;
  togglePublishPanel: () => void;
  focusMode: boolean;
  toggleFocusMode: () => void;
  spellCheck: boolean;
  toggleSpellCheck: () => void;
  showSpellCheckPanel: boolean;
  toggleSpellCheckPanel: () => void;
  showThesaurusPanel: boolean;
  toggleThesaurusPanel: () => void;
  spellErrors: SpellError[];
  setSpellErrors: (errors: SpellError[]) => void;
  autoCorrect: boolean;
  toggleAutoCorrect: () => void;
  mailMerge: import("../types").MailMergeConfig;
  setMailMerge: (config: Partial<import("../types").MailMergeConfig>) => void;
  loadMailMergeCSV: (csvText: string) => void;
  loadMailMergeJSON: (jsonText: string) => void;
  backlinkIndex: Map<string, string[]>;
  showBacklinkPanel: boolean;
  toggleBacklinkPanel: () => void;
  rebuildBacklinks: () => void;
  showGraphView: boolean;
  toggleGraphView: () => void;
  showVersionHistory: boolean;
  toggleVersionHistory: () => void;
  currentVersionId: string | null;
  setCurrentVersionId: (id: string | null) => void;
  encryptedTabs: Set<string>;
  encryptTab: (id: string) => void;
  decryptTab: (id: string) => void;
  showWritingAssistant: boolean;
  toggleWritingAssistant: () => void;
  showCitationManager: boolean;
  toggleCitationManager: () => void;
  /** Document locking */
  lockTab: (tabId: string, reason?: string) => void;
  unlockTab: (tabId: string) => void;
  /** Document properties panel */
  showDocumentProperties: boolean;
  toggleDocumentProperties: () => void;
  /** Building blocks panel */
  showBuildingBlocks: boolean;
  toggleBuildingBlocks: () => void;
  /** Writing stats panel */
  showWritingStats: boolean;
  toggleWritingStats: () => void;
  /** Share settings panel */
  showShareSettings: boolean;
  toggleShareSettings: () => void;
  /** API webhooks panel */
  showAPIWebhooks: boolean;
  toggleAPIWebhooks: () => void;
  /** Plugin manager panel */
  showPluginManager: boolean;
  togglePluginManager: () => void;
  /** Keyboard shortcuts panel */
  showKeyboardShortcuts: boolean;
  toggleKeyboardShortcuts: () => void;
  /** Pomodoro timer */
  showPomodoro: boolean;
  togglePomodoro: () => void;
  /** Workspace intelligence panel */
  showWorkspaceIntelligence: boolean;
  toggleWorkspaceIntelligence: () => void;
  /** Workflow automation panel */
  showWorkflowAutomation: boolean;
  toggleWorkflowAutomation: () => void;
  /** Daily notes panel */
  showDailyNotes: boolean;
  toggleDailyNotes: () => void;
  /** Folder sidebar */
  showFolderSidebar: boolean;
  toggleFolderSidebar: () => void;
  /** Batch operations panel */
  showBatchOperations: boolean;
  toggleBatchOperations: () => void;
  /** REPL / notebook panel */
  showRepl: boolean;
  toggleRepl: () => void;
  /** Debugger panel */
  showDebugger: boolean;
  toggleDebugger: () => void;
  /** Embedded terminal panel */
  showTerminal: boolean;
  toggleTerminal: () => void;
  /** Git status panel */
  showGitPanel: boolean;
  toggleGitPanel: () => void;
  /** Collab panel */
  showCollabPanel: boolean;
  toggleCollabPanel: () => void;
  /** Voice typing active state */
  voiceTypingActive: boolean;
  setVoiceTypingActive: (active: boolean) => void;
  /** Workspace-wide formula variables (named values reusable across documents) */
  workspaceVars: Record<string, string | number>;
  setWorkspaceVar: (name: string, value: string | number) => void;
  deleteWorkspaceVar: (name: string) => void;
  /** Portable mode — minimal chrome, no recent files, no project panel */
  portableMode: boolean;
  togglePortableMode: () => void;
  /** Filtered view query over all open tabs */
  tabFilterQuery: string;
  setTabFilterQuery: (q: string) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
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
  isMacroRecording: false,
  macroPlaybackRunning: false,
  currentMacroName: "",
  currentMacroSteps: [],
  showSettings: false,
  showHelp: false,
  showAIAssistant: false,
  showCommentsSidebar: false,
  showTemplatePicker: false,
  showOutlinePanel: false,
  showFindReplace: false,
  showDocumentBrowser: false,
  showRelatedDocuments: false,
  showPublishPanel: false,
  focusMode: false,
  spellCheck: true,
  showSpellCheckPanel: false,
  showThesaurusPanel: false,
  spellErrors: [],
  autoCorrect: true,
  mailMerge: { enabled: false, dataSource: null, previewRow: 0 },
  backlinkIndex: new Map<string, string[]>(),
  showBacklinkPanel: false,
  showGraphView: false,
  showVersionHistory: false,
  currentVersionId: null,
  encryptedTabs: new Set<string>(),
  showWritingAssistant: false,
  showCitationManager: false,
  showDocumentProperties: false,
  showBuildingBlocks: false,
  showWritingStats: false,
  showShareSettings: false,
  showAPIWebhooks: false,
  showPluginManager: false,
  showKeyboardShortcuts: false,
  showPomodoro: false,
  showWorkspaceIntelligence: false,
  showWorkflowAutomation: false,
  showDailyNotes: false,
  showFolderSidebar: false,
  showBatchOperations: false,
  showCollabPanel: false,
  voiceTypingActive: false,
  workspaceVars: {},
  portableMode: false,
  tabFilterQuery: "",
  showRepl: false,
  showDebugger: false,
  showTerminal: false,
  showGitPanel: false,
  initialized: false,
  formatWarning: null,
  fileNotice: null,
  isReadingAloud: false,
  focusedCommentId: null,
  init: async (opts) => {
    // Workspace-driven callers (App.tsx) hydrate settings/folders/templates but
    // NOT legacy session tabs — the live workspace owns tabs (workspaceSlice) and
    // per-file appStore mirror tabs are created by RichWorkspaceEditor. Passing
    // { restoreTabs: false } starts with empty tabs, replacing the old
    // init()-then-setState({tabs:[]}) wipe dance.
    const restoreTabs = opts?.restoreTabs !== false;
    const persisted = await loadPersistedState();
    const hydratedSettings = normalizeHydratedSettings(persisted.settings, detectSystemLocale());
    syncSpellCheckerLanguage(hydratedSettings);
    // Reload the text that was not stored for file-backed tabs (state from 0.2.1 has it all)
    let storedTabs = persisted.tabs;
    let restoreError: string | null = null;
    if (restoreTabs && (persisted.settings.sessionRestore ?? "lastSession") === "lastSession" && storedTabs.length > 0) {
      const restored = await restoreTabText(storedTabs);
      storedTabs = restored.tabs;
      restoreError = restored.error;
    }
    const restoredClosedTabs = (await restoreTabText(persisted.closedTabs)).tabs;
    // Backfill per-tab note fonts and doc formatting
    const migratedTabs = storedTabs.map((t) => {
      // Backfill docMode for legacy tabs: existing fluxslate tabs default to "note"
      const docMode = t.docMode ?? (t.language === "fluxslate" ? "note" : undefined);
      const base = { ...t, docMode };
      // Split preview was removed: drop the stored viewMode and legacy splitMode fields.
      delete (base as Record<string, unknown>)["viewMode"];
      delete (base as Record<string, unknown>)["splitMode"];

      if (t.language === "fluxslate") {
        return {
          ...base,
          documentLanguage: t.documentLanguage ?? hydratedSettings.spellCheckLanguage,
          textDirection: t.textDirection ?? normalizeTextDirection(t.textDirection, t.documentLanguage ?? hydratedSettings.spellCheckLanguage),
          noteFontFamily: t.noteFontFamily ?? persisted.settings.noteFontFamily,
          noteFontSize: t.noteFontSize ?? persisted.settings.noteFontSize,
          lineHeight: t.lineHeight ?? persisted.settings.lineHeight,
          paragraphSpacing: t.paragraphSpacing ?? persisted.settings.paragraphSpacing,
          pageWidth: t.pageWidth ?? persisted.settings.pageWidth,
          pagePaddingX: t.pagePaddingX ?? persisted.settings.pagePaddingX,
          pagePaddingY: t.pagePaddingY ?? persisted.settings.pagePaddingY,
          firstLineIndent: t.firstLineIndent ?? persisted.settings.firstLineIndent,
        };
      }
      return base;
    });
    // Session restore behavior
    const restore = persisted.settings.sessionRestore ?? "lastSession";
    let tabs: Tab[];
    if (!restoreTabs) {
      tabs = [];
    } else if (restore === "lastSession" && migratedTabs.length > 0) {
      tabs = migratedTabs;
    } else if (restore === "newNote") {
      tabs = [createTab({ docMode: "note" }, hydratedSettings)];
    } else {
      // "newDoc" or empty-state fallback
      tabs = [createTab({ docMode: "doc" }, hydratedSettings)];
    }
    const activeTabId = !restoreTabs
      ? null
      : (restore === "lastSession" ? persisted.activeTabId : null) ?? tabs[0]?.id ?? null;
    set({
      tabs,
      activeTabId,
      settings: hydratedSettings,
      recentFiles: persisted.recentFiles,
      closedTabs: restoredClosedTabs,
      ...(restoreError ? { fileNotice: { message: restoreError, action: "open-file" as const } } : {}),
      folders: persisted.folders,
      tagDefinitions: persisted.tagDefinitions,
      projectRoot: persisted.projectRoot,
      projectExpandedPaths: persisted.projectExpandedPaths,
      macros: persisted.macros,
      workspaceProfiles: persisted.workspaceProfiles,
      initialized: true,
    });
  },

  newTab: () => {
    if (get().isMacroRecording && !get().macroPlaybackRunning) {
      set((s) => ({
        currentMacroSteps: [...s.currentMacroSteps, { id: genAutomationId("macro-step"), action: "newTab" }],
      }));
    }
    const tab = createTab({ docMode: "note" }, get().settings);
    set((s) => {
      const tabs = [...s.tabs, tab];
      persistTabs(tabs, tab.id);
      return { tabs, activeTabId: tab.id };
    });
  },

  newDoc: () => {
    if (get().isMacroRecording && !get().macroPlaybackRunning) {
      set((s) => ({
        currentMacroSteps: [...s.currentMacroSteps, { id: genAutomationId("macro-step"), action: "newDoc" }],
      }));
    }
    const tab = createTab({ docMode: "doc" }, get().settings);
    set((s) => {
      const tabs = [...s.tabs, tab];
      persistTabs(tabs, tab.id);
      return { tabs, activeTabId: tab.id };
    });
  },

  newCodeTab: (lang) => {
    if (get().isMacroRecording && !get().macroPlaybackRunning) {
      set((s) => ({
        currentMacroSteps: [
          ...s.currentMacroSteps,
          { id: genAutomationId("macro-step"), action: "newCodeTab", payload: { language: lang ?? "plaintext" } },
        ],
      }));
    }
    const tab = createTab({
      title: "Untitled Code",
      language: lang ?? "plaintext",
    }, get().settings);
    set((s) => {
      const tabs = [...s.tabs, tab];
      persistTabs(tabs, tab.id);
      return { tabs, activeTabId: tab.id };
    });
  },

  newDatabase: () => {
    // Import inline to avoid circular dependency
    const { useDatabaseStore } = require("./databaseStore");
    const dbId = useDatabaseStore.getState().createDatabase();
    const tab = createTab({
      title: "Untitled Database",
      language: "fluxslate",
      docMode: "database",
      databaseId: dbId,
      content: "",
      savedContent: "",
    }, get().settings);
    set((s) => {
      const tabs = [...s.tabs, tab];
      persistTabs(tabs, tab.id);
      return { tabs, activeTabId: tab.id };
    });
  },

  newWiki: () => {
    const tab = createTab({
      title: "Wiki",
      language: "fluxslate",
      docMode: "wiki",
      content: "",
      savedContent: "",
    }, get().settings);
    set((s) => {
      const tabs = [...s.tabs, tab];
      persistTabs(tabs, tab.id);
      return { tabs, activeTabId: tab.id };
    });
  },

  openFile: async () => {
    const selected = await invoke<string | null>("fs_pick_open_file", {
      filters: getDialogFilters(),
    });
    if (!selected) return;
    await get().openFilePath(selected);
  },

  openFilePath: async (path: string) => {
    if (get().isMacroRecording && !get().macroPlaybackRunning) {
      set((s) => ({
        currentMacroSteps: [
          ...s.currentMacroSteps,
          { id: genAutomationId("macro-step"), action: "openFilePath", payload: { path } },
        ],
      }));
    }
    try {
      // Handle .docx files — read binary, convert to text
      const disk = await readDiskTab(path);
      const existing = get().tabs.find((t) => t.filePath === path);
      if (existing) {
        set({ activeTabId: existing.id });
        return;
      }
      const tab = createTab({
        title: filenameFromPath(path),
        filePath: path,
        savedContent: disk.content,
        ...disk,
      }, get().settings);

      set((s) => {
        const tabs = [...s.tabs, tab];
        const recent = [path, ...s.recentFiles.filter((f) => f !== path)].slice(0, 20);
        persistTabs(tabs, tab.id);
        persistRecentFiles(recent);
        return { tabs, activeTabId: tab.id, recentFiles: recent, fileNotice: null };
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      set({ fileNotice: { message, action: "open-file" } });
      return;
    }
  },

  saveFile: async (tabId) => {
    const id = tabId ?? get().activeTabId;
    if (!id) return;
    const tab = get().tabs.find((t) => t.id === id);
    if (!tab) return;

    if (!tab.filePath) {
      await get().saveFileAs(id);
      return;
    }

    let contentToWrite = tab.content;
    if (isAnyFluxDocumentPath(tab.filePath)) {
      let richContent: unknown;
      try {
        richContent = JSON.parse(tab.content);
      } catch {
        richContent = tab.content;
      }
      // Preserve original `created` timestamp — saving a file should not
      // reset its creation date. We do update `modified`.
      let createdIso = new Date().toISOString();
      try {
        const prev = JSON.parse(tab.savedContent || "{}") as Partial<FluxSlateDocument>;
        if (typeof prev.created === "string" && prev.created) createdIso = prev.created;
      } catch { /* first save — use now */ }
      const doc: FluxSlateDocument = {
        fluxslate: 3,
        title: tab.title,
        created: createdIso,
        modified: new Date().toISOString(),
        format: tab.language === "fluxslate" ? "rich" : "plain",
        contentType: tab.language,
        docMode: tab.docMode,
        pageSize: tab.pageSize,
        margins: tab.marginTop != null ? {
          top: tab.marginTop, bottom: tab.marginBottom ?? 1,
          left: tab.marginLeft ?? 1, right: tab.marginRight ?? 1,
        } : undefined,
        headerFooter: (tab.headerText || tab.footerText) ? {
          headerText: tab.headerText,
          footerText: tab.footerText,
          headerAlign: tab.headerAlign,
          footerAlign: tab.footerAlign,
        } : undefined,
        typography: {
          noteFontFamily: tab.noteFontFamily,
          noteFontSize: tab.noteFontSize,
          lineHeight: tab.lineHeight,
          paragraphSpacing: tab.paragraphSpacing,
          pageWidth: tab.pageWidth,
          pagePaddingX: tab.pagePaddingX,
          pagePaddingY: tab.pagePaddingY,
          firstLineIndent: tab.firstLineIndent,
        },
        content: richContent,
      };
      contentToWrite = JSON.stringify(doc, null, 2);
    } else {
      // Plain-text formats: re-apply original BOM + line endings so we
      // don't silently mutate files just by opening and re-saving.
      contentToWrite = applyEncodingMetadata(contentToWrite, tab);
    }

    try {
      await writeTextFile(tab.filePath, contentToWrite);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      set({ fileNotice: { message, action: "save-as" } });
      return;
    }
    set((s) => ({
      tabs: s.tabs.map((t) => (t.id === id ? { ...t, savedContent: t.content } : t)),
    }));
    persistTabs(
      get().tabs.map((t) => (t.id === id ? { ...t, savedContent: t.content } : t)),
      get().activeTabId
    );
  },

  saveFileAs: async (tabId) => {
    const id = tabId ?? get().activeTabId;
    if (!id) return;
    const tab = get().tabs.find((t) => t.id === id);
    if (!tab) return;

    // Use tab title + extension as suggested filename for unsaved tabs
    let defaultName = tab.filePath ? filenameFromPath(tab.filePath) : undefined;
    if (!defaultName && tab.title) {
      const ext = getFileExtension(tab.language);
      const cleanTitle = tab.title.replace(/[<>:"/\\|?*]/g, "");
      defaultName = cleanTitle.endsWith(ext) ? cleanTitle : cleanTitle + ext;
    }
    const path = await invoke<string | null>("fs_pick_save_file", {
      filters: getDialogFilters(),
      defaultName,
    });
    if (!path) return;

    const targetLang = detectLanguage(path);

    // Check for format loss: rich note → plaintext format
    const isRich = tab.language === "fluxslate";
    const targetIsPlain = !isAnyFluxDocumentPath(path) && !isDocxPath(path);
    if (isRich && targetIsPlain) {
      // Show warning and wait for user decision
      return new Promise<void>((resolve) => {
        set({
          formatWarning: {
            title: "Formatting Will Be Lost",
            message: `Saving as "${filenameFromPath(path)}" will convert your rich note to plain text. Bold, italic, headings, and other formatting will be removed. Save anyway?`,
            onConfirm: async () => {
              set({ formatWarning: null });
              await doSave(id, tab, path, targetLang);
              resolve();
            },
            onCancel: () => {
              set({ formatWarning: null });
              resolve();
            },
          },
        });
      });
    }

    await doSave(id, tab, path, targetLang);

    async function doSave(saveId: string, saveTab: Tab, savePath: string, lang: Language) {
      // Handle .docx export — write binary
      if (isDocxPath(savePath)) {
        const { textToDocx, richToDocx } = await import("../lib/docxUtils");
        const buffer =
          saveTab.language === "fluxslate"
            ? await richToDocx(saveTab.content, saveTab.title)
            : await textToDocx(saveTab.content, saveTab.title);
        await invoke("fs_write_file_bytes", {
          path: savePath,
          contents: Array.from(buffer),
        });
        set((s) => ({
          tabs: s.tabs.map((t) =>
            t.id === saveId
              ? { ...t, filePath: savePath, title: filenameFromPath(savePath), savedContent: t.content }
              : t
          ),
        }));
        const recent = [savePath, ...get().recentFiles.filter((f) => f !== savePath)].slice(0, 20);
        persistTabs(get().tabs, get().activeTabId);
        persistRecentFiles(recent);
        set({ recentFiles: recent });
        return;
      }

      let contentToWrite = saveTab.content;

      // For rich notes saved as plain text, extract text content
      if (saveTab.language === "fluxslate" && !isAnyFluxDocumentPath(savePath)) {
        try {
          const json = JSON.parse(saveTab.content);
          const extractText = (node: { text?: string; content?: unknown[] }): string => {
            if (node.text) return node.text;
            if (node.content) return node.content.map((c) => extractText(c as { text?: string; content?: unknown[] })).join("");
            return "";
          };
          const blocks = (json.content ?? []).map((block: { type?: string; content?: unknown[] }) => {
            return extractText(block as { text?: string; content?: unknown[] });
          });
          contentToWrite = blocks.join("\n");
        } catch {
          // Keep raw content
        }
      }

      if (isAnyFluxDocumentPath(savePath)) {
        let richContent: unknown;
        try {
          richContent = JSON.parse(saveTab.content);
        } catch {
          richContent = saveTab.content;
        }
        // Preserve original `created` timestamp across Save As when possible.
        let createdIso = new Date().toISOString();
        try {
          const prev = JSON.parse(saveTab.savedContent || "{}") as Partial<FluxSlateDocument>;
          if (typeof prev.created === "string" && prev.created) createdIso = prev.created;
        } catch { /* new document — use now */ }
        const doc: FluxSlateDocument = {
          fluxslate: 3,
          title: filenameFromPath(savePath),
          created: createdIso,
          modified: new Date().toISOString(),
          format: saveTab.language === "fluxslate" ? "rich" : "plain",
          contentType: saveTab.language,
          docMode: saveTab.docMode,
          pageSize: saveTab.pageSize,
          margins: saveTab.marginTop != null ? {
            top: saveTab.marginTop, bottom: saveTab.marginBottom ?? 1,
            left: saveTab.marginLeft ?? 1, right: saveTab.marginRight ?? 1,
          } : undefined,
          headerFooter: (saveTab.headerText || saveTab.footerText) ? {
            headerText: saveTab.headerText,
            footerText: saveTab.footerText,
            headerAlign: saveTab.headerAlign,
            footerAlign: saveTab.footerAlign,
          } : undefined,
          typography: {
            noteFontFamily: saveTab.noteFontFamily,
            noteFontSize: saveTab.noteFontSize,
            lineHeight: saveTab.lineHeight,
            paragraphSpacing: saveTab.paragraphSpacing,
            pageWidth: saveTab.pageWidth,
            pagePaddingX: saveTab.pagePaddingX,
            pagePaddingY: saveTab.pagePaddingY,
            firstLineIndent: saveTab.firstLineIndent,
          },
          content: richContent,
        };
        contentToWrite = JSON.stringify(doc, null, 2);
        if (isLegacyFluxDocumentPath(savePath)) {
          console.warn("Saving to legacy .fpd format for compatibility; prefer .fxd for new documents.");
        }
      } else {
        // Plain-text target: re-apply detected BOM + line ending so we
        // don't corrupt files round-tripped through the editor.
        contentToWrite = applyEncodingMetadata(contentToWrite, saveTab);
      }

      await writeTextFile(savePath, contentToWrite);
      set((s) => ({
        tabs: s.tabs.map((t) =>
          t.id === saveId
            ? {
                ...t,
                filePath: savePath,
                title: filenameFromPath(savePath),
                language: lang === "fluxslate" ? "fluxslate" : lang,
                savedContent: t.content,
              }
            : t
        ),
      }));
      const recent = [savePath, ...get().recentFiles.filter((f) => f !== savePath)].slice(0, 20);
      persistTabs(get().tabs, get().activeTabId);
      persistRecentFiles(recent);
      set({ recentFiles: recent });
    }
  },

  closeTab: (tabId) => {
    set((s) => {
      const closing = s.tabs.find((t) => t.id === tabId);
      const idx = s.tabs.findIndex((t) => t.id === tabId);
      const tabs = s.tabs.filter((t) => t.id !== tabId);

      // Cache unsaved tabs
      let closedTabs = s.closedTabs;
      if (closing && closing.content !== closing.savedContent) {
        closedTabs = [closing, ...closedTabs].slice(0, 10);
        persistClosedTabs(closedTabs);
      }

      if (tabs.length === 0) {
        const fresh = createTab({ docMode: "doc" }, s.settings);
        tabs.push(fresh);
      }
      let activeTabId = s.activeTabId;
      if (activeTabId === tabId) {
        const newIdx = Math.min(idx, tabs.length - 1);
        activeTabId = tabs[newIdx]?.id ?? null;
      }
      persistTabs(tabs, activeTabId);
      return { tabs, activeTabId, closedTabs };
    });
  },

  restoreClosedTab: () => {
    set((s) => {
      if (s.closedTabs.length === 0) return s;
      const [restored, ...rest] = s.closedTabs;
      const tab = { ...restored, id: genId() };
      const tabs = [...s.tabs, tab];
      persistTabs(tabs, tab.id);
      persistClosedTabs(rest);
      return { tabs, activeTabId: tab.id, closedTabs: rest };
    });
  },

  setActiveTab: (tabId) => {
    set({ activeTabId: tabId });
    persistTabs(get().tabs, tabId);
  },

  renameTab: (tabId, title) => {
    if (tabId === get().activeTabId && get().isMacroRecording && !get().macroPlaybackRunning) {
      set((s) => ({
        currentMacroSteps: [
          ...s.currentMacroSteps,
          { id: genAutomationId("macro-step"), action: "renameActiveTab", payload: { title } },
        ],
      }));
    }
    set((s) => {
      const tabs = s.tabs.map((t) => (t.id === tabId ? { ...t, title } : t));
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  updateContent: (tabId, content) => {
    if (tabId === get().activeTabId && get().isMacroRecording && !get().macroPlaybackRunning) {
      set((s) => ({
        currentMacroSteps: [
          ...s.currentMacroSteps,
          { id: genAutomationId("macro-step"), action: "updateActiveContent", payload: { content } },
        ],
      }));
    }
    set((s) => ({
      tabs: s.tabs.map((t) => (t.id === tabId ? { ...t, content } : t)),
    }));
  },

  updateNotebook: (tabId, notebook) => {
    set((s) => {
      const tabs = s.tabs.map((t) => (t.id === tabId ? { ...t, notebook } : t));
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  updateCursor: (tabId, line, col) => {
    set((s) => ({
      tabs: s.tabs.map((t) => (t.id === tabId ? { ...t, cursorLine: line, cursorCol: col } : t)),
    }));
  },

  openProjectFolder: async () => {
    const folder = await invoke<string | null>("fs_pick_workspace");
    if (!folder) return;
    set({ projectRoot: folder, projectExpandedPaths: [folder], showFolderSidebar: true });
    persistProjectState(folder, [folder]);
  },

  setProjectRoot: (path) => {
    const expanded = path ? [path] : [];
    set({ projectRoot: path, projectExpandedPaths: expanded });
    persistProjectState(path, expanded);
  },

  toggleProjectPathExpanded: (path) => {
    set((s) => {
      const expanded = s.projectExpandedPaths.includes(path)
        ? s.projectExpandedPaths.filter((item) => item !== path)
        : [...s.projectExpandedPaths, path];
      persistProjectState(s.projectRoot, expanded);
      return { projectExpandedPaths: expanded };
    });
  },

  startMacroRecording: (name) => {
    set({
      isMacroRecording: true,
      currentMacroName: name.trim() || `Macro ${new Date().toLocaleTimeString()}`,
      currentMacroSteps: [],
    });
  },

  stopMacroRecording: (save) => {
    set((s) => {
      const nextMacros = save && s.currentMacroSteps.length > 0
        ? [
            {
              id: genAutomationId("macro"),
              name: s.currentMacroName || `Macro ${new Date().toLocaleTimeString()}`,
              createdAt: Date.now(),
              steps: s.currentMacroSteps,
            },
            ...s.macros,
          ]
        : s.macros;
      persistAutomationState(nextMacros, s.workspaceProfiles);
      return {
        macros: nextMacros,
        isMacroRecording: false,
        currentMacroName: "",
        currentMacroSteps: [],
      };
    });
  },

  playMacro: async (id) => {
    const macro = get().macros.find((item) => item.id === id);
    if (!macro) return;
    set({ macroPlaybackRunning: true });
    try {
      for (const step of macro.steps) {
        switch (step.action) {
          case "newTab":
            get().newTab();
            break;
          case "newDoc":
            get().newDoc();
            break;
          case "newCodeTab":
            get().newCodeTab((step.payload?.language as Language | undefined) ?? "plaintext");
            break;
          case "renameActiveTab": {
            const activeTabId = get().activeTabId;
            if (activeTabId) get().renameTab(activeTabId, String(step.payload?.title ?? ""));
            break;
          }
          case "updateActiveContent": {
            const activeTabId = get().activeTabId;
            if (activeTabId) get().updateContent(activeTabId, String(step.payload?.content ?? ""));
            break;
          }
          case "openFilePath":
            if (typeof step.payload?.path === "string") {
              await get().openFilePath(step.payload.path);
            }
            break;
          case "toggleFolderSidebar":
            get().toggleFolderSidebar();
            break;
          case "toggleGitPanel":
            get().toggleGitPanel();
            break;
          case "toggleRepl":
            get().toggleRepl();
            break;
        }
      }
    } finally {
      set({ macroPlaybackRunning: false });
    }
  },

  deleteMacro: (id) => {
    set((s) => {
      const macros = s.macros.filter((item) => item.id !== id);
      persistAutomationState(macros, s.workspaceProfiles);
      return { macros };
    });
  },

  saveWorkspaceProfile: (name) => {
    set((s) => {
      const profile: WorkspaceProfile = {
        id: genAutomationId("profile"),
        name: name.trim() || `Profile ${new Date().toLocaleTimeString()}`,
        createdAt: Date.now(),
        projectRoot: s.projectRoot,
        activeTabId: s.activeTabId,
        tabs: s.tabs,
        panelState: {
          showDocumentBrowser: s.showDocumentBrowser,
          showFolderSidebar: s.showFolderSidebar,
          showGitPanel: s.showGitPanel,
          showRepl: s.showRepl,
          showTerminal: s.showTerminal,
        },
      };
      const workspaceProfiles = [profile, ...s.workspaceProfiles];
      persistAutomationState(s.macros, workspaceProfiles);
      return { workspaceProfiles };
    });
  },

  loadWorkspaceProfile: (id) => {
    const profile = get().workspaceProfiles.find((item) => item.id === id);
    if (!profile) return;
    set({
      tabs: profile.tabs.map((tab) => ({ ...tab })),
      activeTabId: profile.activeTabId,
      projectRoot: profile.projectRoot,
      projectExpandedPaths: profile.projectRoot ? [profile.projectRoot] : [],
      showDocumentBrowser: profile.panelState.showDocumentBrowser,
      showFolderSidebar: profile.panelState.showFolderSidebar,
      showGitPanel: profile.panelState.showGitPanel,
      showRepl: profile.panelState.showRepl,
      showTerminal: profile.panelState.showTerminal,
    });
    persistTabs(profile.tabs, profile.activeTabId);
    persistProjectState(profile.projectRoot, profile.projectRoot ? [profile.projectRoot] : []);
  },

  deleteWorkspaceProfile: (id) => {
    set((s) => {
      const workspaceProfiles = s.workspaceProfiles.filter((item) => item.id !== id);
      persistAutomationState(s.macros, workspaceProfiles);
      return { workspaceProfiles };
    });
  },

  setLanguage: (tabId, lang) => {
    set((s) => {
      const tabs = s.tabs.map((t) => (t.id === tabId ? { ...t, language: lang } : t));
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  updateDocSettings: (tabId, patch) => {
    set((s) => {
      const tabs = s.tabs.map((t) => {
        if (t.id !== tabId) return t;
        const next = { ...t, ...patch };
        if (patch.documentLanguage && !patch.textDirection) {
          next.textDirection = normalizeTextDirection(next.textDirection, patch.documentLanguage);
        }
        return next;
      });
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  createFolder: (name, parentId = null) => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const id = genAutomationId("folder");
    set((s) => {
      const folders = [...s.folders, { id, name: trimmed, parentId }];
      persistOrganizationState(folders, s.tagDefinitions);
      return { folders };
    });
    return id;
  },

  deleteFolder: (folderId) => {
    set((s) => {
      const affected = new Set(collectFolderIds(s.folders, folderId));
      const folders = s.folders.filter((folder) => !affected.has(folder.id));
      const tabs = s.tabs.map((tab) =>
        affected.has(tab.folderId ?? "") ? { ...tab, folderId: null } : tab
      );
      persistOrganizationState(folders, s.tagDefinitions);
      persistTabs(tabs, s.activeTabId);
      return { folders, tabs };
    });
  },

  renameFolder: (folderId, name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    set((s) => {
      const folders = s.folders.map((folder) =>
        folder.id === folderId ? { ...folder, name: trimmed } : folder
      );
      persistOrganizationState(folders, s.tagDefinitions);
      return { folders };
    });
  },

  moveFolder: (folderId, newParentId) => {
    set((s) => {
      const folders = s.folders.map((folder) =>
        folder.id === folderId ? { ...folder, parentId: newParentId } : folder
      );
      persistOrganizationState(folders, s.tagDefinitions);
      return { folders };
    });
  },

  moveDocumentToFolder: (tabId, folderId) => {
    set((s) => {
      const tabs = s.tabs.map((tab) =>
        tab.id === tabId ? { ...tab, folderId } : tab
      );
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  toggleArchiveTab: (tabId) => {
    set((s) => {
      const tabs = s.tabs.map((tab) =>
        tab.id === tabId ? { ...tab, archived: !tab.archived } : tab
      );
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  createTagDefinition: (name, parentId = null, icon) => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const id = genAutomationId("tag");
    set((s) => {
      const tagDefinitions = [...s.tagDefinitions, { id, name: trimmed, parentId, icon }];
      persistOrganizationState(s.folders, tagDefinitions);
      return { tagDefinitions };
    });
    return id;
  },

  deleteTagDefinition: (tagId) => {
    set((s) => {
      const deleted = new Set<string>();
      const queue = [tagId];
      while (queue.length > 0) {
        const current = queue.shift()!;
        deleted.add(current);
        s.tagDefinitions
          .filter((tag) => tag.parentId === current)
          .forEach((tag) => queue.push(tag.id));
      }
      const deletedPaths = new Set(
        s.tagDefinitions
          .filter((tag) => deleted.has(tag.id))
          .map((tag) => buildTagPath(tag.id, s.tagDefinitions))
          .filter((value): value is string => Boolean(value))
      );
      const tagDefinitions = s.tagDefinitions.filter((tag) => !deleted.has(tag.id));
      const tabs = s.tabs.map((tab) => ({
        ...tab,
        tags: (tab.tags ?? []).filter((tag) => {
          const cleaned = tag.replace(/^#/, "");
          return ![...deletedPaths].some((path) => cleaned === path || cleaned.startsWith(`${path}/`));
        }),
      }));
      persistOrganizationState(s.folders, tagDefinitions);
      persistTabs(tabs, s.activeTabId);
      return { tagDefinitions, tabs };
    });
  },

  renameTagDefinition: (tagId, name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    set((s) => {
      if (!s.tagDefinitions.some((tag) => tag.id === tagId)) return s;
      const previousPath = buildTagPath(tagId, s.tagDefinitions);
      const tagDefinitions = s.tagDefinitions.map((tag) =>
        tag.id === tagId ? { ...tag, name: trimmed } : tag
      );
      const nextPath = buildTagPath(tagId, tagDefinitions);
      const tabs = s.tabs.map((tab) => ({
        ...tab,
        tags: (tab.tags ?? []).map((tag) => {
          const cleaned = tag.replace(/^#/, "");
          if (!previousPath || !nextPath) return cleaned;
          if (cleaned === previousPath) return nextPath;
          if (cleaned.startsWith(`${previousPath}/`)) {
            return `${nextPath}${cleaned.slice(previousPath.length)}`;
          }
          return cleaned;
        }),
      }));
      persistOrganizationState(s.folders, tagDefinitions);
      persistTabs(tabs, s.activeTabId);
      return { tagDefinitions, tabs };
    });
  },

  addTagToDocument: (tabId, tagId) => {
    set((s) => {
      const path = buildTagPath(tagId, s.tagDefinitions);
      if (!path) return s;
      const tabs = s.tabs.map((tabItem) => {
        if (tabItem.id !== tabId) return tabItem;
        const nextTags = new Set(tabItem.tags ?? []);
        nextTags.add(path);
        return { ...tabItem, tags: [...nextTags] };
      });
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  removeTagFromDocument: (tabId, tagId) => {
    set((s) => {
      const path = buildTagPath(tagId, s.tagDefinitions);
      if (!path) return s;
      const tabs = s.tabs.map((tabItem) => {
        if (tabItem.id !== tabId) return tabItem;
        return {
          ...tabItem,
          tags: (tabItem.tags ?? []).filter((item) => item !== path),
        };
      });
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  setLocale: (locale) => {
    set((s) => {
      const settings = {
        ...s.settings,
        locale,
        spellCheckLanguage: s.settings.installedDictionaries.includes(locale) ? locale : s.settings.spellCheckLanguage,
        grammarCheckLanguage: locale,
      };
      syncSpellCheckerLanguage(settings);
      persistSettings(settings);
      return { settings };
    });
  },

  setSpellCheckLanguage: (language) => {
    set((s) => {
      const installed = s.settings.installedDictionaries.includes(language)
        ? s.settings.installedDictionaries
        : [...s.settings.installedDictionaries, language];
      const settings = { ...s.settings, spellCheckLanguage: language, installedDictionaries: installed };
      syncSpellCheckerLanguage(settings);
      persistSettings(settings);
      return { settings };
    });
  },

  setGrammarCheckLanguage: (language) => {
    set((s) => {
      const settings = { ...s.settings, grammarCheckLanguage: language };
      persistSettings(settings);
      return { settings };
    });
  },

  setDocumentLanguage: (tabId, language) => {
    set((s) => {
      const tabs = s.tabs.map((tab) =>
        tab.id === tabId
          ? { ...tab, documentLanguage: language, textDirection: normalizeTextDirection(tab.textDirection, language) }
          : tab
      );
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  setTextDirection: (tabId, direction) => {
    set((s) => {
      const tabs = s.tabs.map((tab) =>
        tab.id === tabId ? { ...tab, textDirection: direction } : tab
      );
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  downloadDictionary: async (language) => {
    const available = getAvailableDictionaryCodes();
    if (!available.includes(language)) {
      throw new Error(`Unsupported dictionary: ${language}`);
    }
    set((s) => {
      const installed = s.settings.installedDictionaries.includes(language)
        ? s.settings.installedDictionaries
        : [...s.settings.installedDictionaries, language];
      const settings = { ...s.settings, installedDictionaries: installed };
      persistSettings(settings);
      return { settings };
    });
  },

  applyDocSettingsToAllTabs: () => {
    const activeTab = get().tabs.find((t) => t.id === get().activeTabId);
    if (!activeTab) return;
    const patch: Partial<Tab> = {};
    if (activeTab.noteFontFamily != null) patch.noteFontFamily = activeTab.noteFontFamily;
    if (activeTab.noteFontSize != null) patch.noteFontSize = activeTab.noteFontSize;
    if (activeTab.lineHeight != null) patch.lineHeight = activeTab.lineHeight;
    if (activeTab.paragraphSpacing != null) patch.paragraphSpacing = activeTab.paragraphSpacing;
    if (activeTab.pageWidth != null) patch.pageWidth = activeTab.pageWidth;
    if (activeTab.pagePaddingX != null) patch.pagePaddingX = activeTab.pagePaddingX;
    if (activeTab.pagePaddingY != null) patch.pagePaddingY = activeTab.pagePaddingY;
    if (activeTab.firstLineIndent != null) patch.firstLineIndent = activeTab.firstLineIndent;
    set((s) => {
      const tabs = s.tabs.map((t) =>
        t.language === "fluxslate" ? { ...t, ...patch } : t
      );
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  saveDocAsDefault: () => {
    const tab = get().tabs.find((t) => t.id === get().activeTabId);
    if (!tab) return;
    const patch: Partial<Settings> = {};
    if (tab.noteFontFamily != null) patch.noteFontFamily = tab.noteFontFamily;
    if (tab.noteFontSize != null) patch.noteFontSize = tab.noteFontSize;
    if (tab.lineHeight != null) patch.lineHeight = tab.lineHeight;
    if (tab.paragraphSpacing != null) patch.paragraphSpacing = tab.paragraphSpacing;
    if (tab.pageWidth != null) patch.pageWidth = tab.pageWidth;
    if (tab.pagePaddingX != null) patch.pagePaddingX = tab.pagePaddingX;
    if (tab.pagePaddingY != null) patch.pagePaddingY = tab.pagePaddingY;
    if (tab.firstLineIndent != null) patch.firstLineIndent = tab.firstLineIndent;
    get().updateSettings(patch);
  },

  saveDocAsTemplate: (name) => {
    const tab = get().tabs.find((t) => t.id === get().activeTabId);
    const s = get().settings;
    if (!tab) return;
    const tpl: DocumentTemplate = {
      id: `tpl-user-${Date.now()}`,
      name,
      builtIn: false,
      noteFontFamily: tab.noteFontFamily ?? s.noteFontFamily,
      noteFontSize: tab.noteFontSize ?? s.noteFontSize,
      lineHeight: tab.lineHeight ?? s.lineHeight,
      paragraphSpacing: tab.paragraphSpacing ?? s.paragraphSpacing,
      pageWidth: tab.pageWidth ?? s.pageWidth,
      pagePaddingX: tab.pagePaddingX ?? s.pagePaddingX,
      pagePaddingY: tab.pagePaddingY ?? s.pagePaddingY,
      firstLineIndent: tab.firstLineIndent ?? s.firstLineIndent,
    };
    get().updateSettings({ templates: [...(s.templates ?? []), tpl] });
  },

  deleteTemplate: (id) => {
    const s = get().settings;
    get().updateSettings({ templates: (s.templates ?? []).filter((t) => t.id !== id) });
  },

  applyTemplate: (tabId, templateId) => {
    const s = get().settings;
    const allTemplates = [...BUILT_IN_TEMPLATES, ...(s.templates ?? [])];
    const tpl = allTemplates.find((t) => t.id === templateId);
    if (!tpl) return;
    get().updateDocSettings(tabId, {
      noteFontFamily: tpl.noteFontFamily,
      noteFontSize: tpl.noteFontSize,
      lineHeight: tpl.lineHeight,
      paragraphSpacing: tpl.paragraphSpacing,
      pageWidth: tpl.pageWidth,
      pagePaddingX: tpl.pagePaddingX,
      pagePaddingY: tpl.pagePaddingY,
      firstLineIndent: tpl.firstLineIndent,
    });
  },

  closeOtherTabs: (tabId) => {
    set((s) => {
      const keep = s.tabs.find((t) => t.id === tabId);
      if (!keep) return s;
      const closing = s.tabs.filter((t) => t.id !== tabId);
      let closedTabs = s.closedTabs;
      for (const c of closing) {
        if (c.content !== c.savedContent) {
          closedTabs = [c, ...closedTabs].slice(0, 10);
        }
      }
      persistClosedTabs(closedTabs);
      const tabs = [keep];
      persistTabs(tabs, tabId);
      return { tabs, activeTabId: tabId, closedTabs };
    });
  },

  closeAllTabs: () => {
    set((s) => {
      let closedTabs = s.closedTabs;
      for (const c of s.tabs) {
        if (c.content !== c.savedContent) {
          closedTabs = [c, ...closedTabs].slice(0, 10);
        }
      }
      persistClosedTabs(closedTabs);
      const fresh = createTab({ docMode: "doc" }, s.settings);
      const tabs = [fresh];
      persistTabs(tabs, fresh.id);
      return { tabs, activeTabId: fresh.id, closedTabs };
    });
  },

  duplicateTab: (tabId) => {
    const src = get().tabs.find((t) => t.id === tabId);
    if (!src) return;
    const dup = createTab({
      title: `${src.title} (copy)`,
      filePath: null,
      content: src.content,
      savedContent: "",
      language: src.language,
      docMode: src.docMode,
      noteFontFamily: src.noteFontFamily,
      noteFontSize: src.noteFontSize,
      lineHeight: src.lineHeight,
      paragraphSpacing: src.paragraphSpacing,
      pageWidth: src.pageWidth,
      pagePaddingX: src.pagePaddingX,
      pagePaddingY: src.pagePaddingY,
      firstLineIndent: src.firstLineIndent,
      pageSize: src.pageSize,
      marginTop: src.marginTop,
      marginBottom: src.marginBottom,
      marginLeft: src.marginLeft,
      marginRight: src.marginRight,
      headerText: src.headerText,
      footerText: src.footerText,
      headerAlign: src.headerAlign,
      footerAlign: src.footerAlign,
      tags: src.tags,
      folderId: src.folderId ?? null,
      archived: src.archived,
      documentLanguage: src.documentLanguage,
      textDirection: src.textDirection,
    });
    set((s) => {
      const tabs = [...s.tabs, dup];
      persistTabs(tabs, dup.id);
      return { tabs, activeTabId: dup.id };
    });
  },

  moveTab: (fromIndex, toIndex) => {
    set((s) => {
      const tabs = [...s.tabs];
      const [moved] = tabs.splice(fromIndex, 1);
      tabs.splice(toIndex, 0, moved);
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  updateSettings: (patch) => {
    set((s) => {
      const settings = { ...s.settings, ...patch };
      syncSpellCheckerLanguage(settings);
      persistSettings(settings);
      return { settings };
    });
  },

  toggleSettings: () => {
    set((s) => ({ showSettings: !s.showSettings }));
  },

  toggleHelp: () => {
    set((s) => ({ showHelp: !s.showHelp }));
  },

  toggleAIAssistant: () => {
    set((s) => ({ showAIAssistant: !s.showAIAssistant }));
  },

  dismissFormatWarning: () => {
    set({ formatWarning: null });
  },

  readAloud: (text: string) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.onend = () => set({ isReadingAloud: false });
    utterance.onerror = () => set({ isReadingAloud: false });
    set({ isReadingAloud: true });
    window.speechSynthesis.speak(utterance);
  },
  stopReadAloud: () => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    set({ isReadingAloud: false });
  },

  toggleTemplatePicker: () => {
    set((s) => ({ showTemplatePicker: !s.showTemplatePicker }));
  },

  toggleCommentsSidebar: () => {
    set((s) => ({ showCommentsSidebar: !s.showCommentsSidebar }));
  },

  toggleOutlinePanel: () => {
    set((s) => ({ showOutlinePanel: !s.showOutlinePanel }));
  },

  toggleFindReplace: () => {
    set((s) => ({ showFindReplace: !s.showFindReplace }));
  },

  toggleFocusMode: () => {
    set((s) => ({ focusMode: !s.focusMode }));
  },

  toggleSpellCheck: () => {
    set((s) => ({ spellCheck: !s.spellCheck }));
  },

  toggleSpellCheckPanel: () => {
    set((s) => ({ showSpellCheckPanel: !s.showSpellCheckPanel, showThesaurusPanel: s.showSpellCheckPanel ? s.showThesaurusPanel : false }));
  },

  toggleThesaurusPanel: () => {
    set((s) => ({ showThesaurusPanel: !s.showThesaurusPanel, showSpellCheckPanel: s.showThesaurusPanel ? s.showSpellCheckPanel : false }));
  },

  toggleWritingAssistant: () => {
    set((s) => ({ showWritingAssistant: !s.showWritingAssistant }));
  },

  toggleCitationManager: () => {
    set((s) => ({ showCitationManager: !s.showCitationManager }));
  },

  setSpellErrors: (errors: SpellError[]) => {
    set({ spellErrors: errors });
  },

  toggleAutoCorrect: () => {
    set((s) => ({ autoCorrect: !s.autoCorrect }));
  },
  setMailMerge: (config) => {
    set((s) => ({ mailMerge: { ...s.mailMerge, ...config } }));
  },
  loadMailMergeCSV: (csvText) => {
    const lines = csvText.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) return;
    const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
    const rows = lines.slice(1).map((line) => {
      const vals = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
      const row: Record<string, string> = {};
      headers.forEach((h, i) => { row[h] = vals[i] ?? ''; });
      return row;
    });
    set({ mailMerge: { enabled: true, dataSource: { headers, rows }, previewRow: 0 } });
  },
  loadMailMergeJSON: (jsonText) => {
    try {
      const parsed = JSON.parse(jsonText);
      // Accept array of objects or { records: [...] } / { data: [...] } wrappers
      const rawRows: Record<string, unknown>[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.records)
          ? parsed.records
          : Array.isArray(parsed.data)
            ? parsed.data
            : [];
      if (rawRows.length === 0) return;
      const headers = Object.keys(rawRows[0]);
      const rows = rawRows.map((obj) => {
        const row: Record<string, string> = {};
        headers.forEach((h) => { row[h] = obj[h] != null ? String(obj[h]) : ''; });
        return row;
      });
      set({ mailMerge: { enabled: true, dataSource: { headers, rows }, previewRow: 0 } });
    } catch {
      // Invalid JSON — silently skip
    }
  },

  toggleBacklinkPanel: () => {
    set((s) => ({ showBacklinkPanel: !s.showBacklinkPanel }));
  },

  rebuildBacklinks: () => {
    const tabs = get().tabs;
    const index = buildBacklinkIndex(tabs);
    set({ backlinkIndex: index });
  },

  toggleGraphView: () => {
    set((s) => ({ showGraphView: !s.showGraphView }));
  },

  toggleVersionHistory: () => {
    set((s) => ({ showVersionHistory: !s.showVersionHistory }));
  },

  setCurrentVersionId: (id: string | null) => {
    set({ currentVersionId: id });
  },

  encryptTab: (id: string) => {
    set((s) => {
      const next = new Set(s.encryptedTabs);
      next.add(id);
      return { encryptedTabs: next };
    });
  },

  decryptTab: (id: string) => {
    set((s) => {
      const next = new Set(s.encryptedTabs);
      next.delete(id);
      return { encryptedTabs: next };
    });
  },

  addComment: (tabId, comment) => {
    set((s) => {
      const tabs = s.tabs.map((t) => {
        if (t.id !== tabId) return t;
        return { ...t, comments: [...(t.comments ?? []), comment] };
      });
      persistTabs(tabs, s.activeTabId);
      return { tabs, showCommentsSidebar: true };
    });
  },

  resolveComment: (tabId, commentId) => {
    set((s) => {
      const tabs = s.tabs.map((t) => {
        if (t.id !== tabId) return t;
        return {
          ...t,
          comments: (t.comments ?? []).map((c) =>
            c.id === commentId ? { ...c, resolved: !c.resolved } : c
          ),
        };
      });
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  deleteComment: (tabId, commentId) => {
    // Dispatch event to remove the mark from the editor
    window.dispatchEvent(
      new CustomEvent("fluxslate:remove-comment-mark", {
        detail: { commentId },
      })
    );
    set((s) => {
      const tabs = s.tabs.map((t) => {
        if (t.id !== tabId) return t;
        return {
          ...t,
          comments: (t.comments ?? []).filter((c) => c.id !== commentId),
        };
      });
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  addCommentReply: (tabId, commentId, reply) => {
    set((s) => {
      const tabs = s.tabs.map((t) => {
        if (t.id !== tabId) return t;
        return {
          ...t,
          comments: (t.comments ?? []).map((c) =>
            c.id === commentId
              ? { ...c, replies: [...(c.replies ?? []), reply] }
              : c
          ),
        };
      });
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  setFocusedCommentId: (id) => {
    set({ focusedCommentId: id });
  },

  showSuggestingPanel: false,

  toggleSuggestingPanel: () => {
    set((s) => ({ showSuggestingPanel: !s.showSuggestingPanel }));
  },

  showCommandPalette: false,

  toggleCommandPalette: () => {
    set((s) => ({ showCommandPalette: !s.showCommandPalette }));
  },

  toggleSuggestingMode: (tabId?) => {
    set((s) => {
      const id = tabId ?? s.activeTabId;
      if (!id) return s;
      const tabs = s.tabs.map((t) => {
        if (t.id !== id) return t;
        return { ...t, suggestingMode: !t.suggestingMode };
      });
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  togglePin: (tabId) => {
    set((s) => {
      const tabs = s.tabs.map((t) =>
        t.id === tabId ? { ...t, pinned: !t.pinned } : t
      );
      // Sort: pinned tabs come first, preserve relative order otherwise
      const pinned = tabs.filter((t) => t.pinned);
      const unpinned = tabs.filter((t) => !t.pinned);
      const sorted = [...pinned, ...unpinned];
      persistTabs(sorted, s.activeTabId);
      return { tabs: sorted };
    });
  },

  toggleStar: (tabId) => {
    set((s) => {
      const tabs = s.tabs.map((t) =>
        t.id === tabId ? { ...t, starred: !t.starred } : t
      );
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  toggleDocumentBrowser: () => {
    set((s) => ({ showDocumentBrowser: !s.showDocumentBrowser }));
  },

  lockTab: (tabId, reason) => {
    set((s) => {
      const tabs = s.tabs.map((t) =>
        t.id === tabId ? { ...t, locked: true, lockReason: reason } : t
      );
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  unlockTab: (tabId) => {
    set((s) => {
      const tabs = s.tabs.map((t) =>
        t.id === tabId ? { ...t, locked: false, lockReason: undefined } : t
      );
      persistTabs(tabs, s.activeTabId);
      return { tabs };
    });
  },

  toggleDocumentProperties: () => {
    set((s) => ({ showDocumentProperties: !s.showDocumentProperties }));
  },

  toggleBuildingBlocks: () => {
    set((s) => ({ showBuildingBlocks: !s.showBuildingBlocks }));
  },
  toggleWritingStats: () => {
    set((s) => ({ showWritingStats: !s.showWritingStats }));
  },
  toggleShareSettings: () => {
    set((s) => ({ showShareSettings: !s.showShareSettings }));
  },
  toggleAPIWebhooks: () => {
    set((s) => ({ showAPIWebhooks: !s.showAPIWebhooks }));
  },
  togglePluginManager: () => {
    set((s) => ({ showPluginManager: !s.showPluginManager }));
  },
  toggleKeyboardShortcuts: () => {
    set((s) => ({ showKeyboardShortcuts: !s.showKeyboardShortcuts }));
  },
  togglePomodoro: () => {
    set((s) => ({ showPomodoro: !s.showPomodoro }));
  },
  toggleWorkspaceIntelligence: () => {
    set((s) => ({ showWorkspaceIntelligence: !s.showWorkspaceIntelligence }));
  },
  toggleWorkflowAutomation: () => {
    set((s) => ({ showWorkflowAutomation: !s.showWorkflowAutomation }));
  },
  toggleRelatedDocuments: () => {
    set((s) => ({ showRelatedDocuments: !s.showRelatedDocuments }));
  },
  togglePublishPanel: () => {
    set((s) => ({ showPublishPanel: !s.showPublishPanel }));
  },
  toggleDailyNotes: () => {
    set((s) => ({ showDailyNotes: !s.showDailyNotes }));
  },
  toggleFolderSidebar: () => {
    if (get().isMacroRecording && !get().macroPlaybackRunning) {
      set((s) => ({
        currentMacroSteps: [...s.currentMacroSteps, { id: genAutomationId("macro-step"), action: "toggleFolderSidebar" }],
      }));
    }
    set((s) => ({ showFolderSidebar: !s.showFolderSidebar }));
  },
  toggleBatchOperations: () => {
    set((s) => ({ showBatchOperations: !s.showBatchOperations }));
  },
  toggleRepl: () => {
    if (get().isMacroRecording && !get().macroPlaybackRunning) {
      set((s) => ({
        currentMacroSteps: [...s.currentMacroSteps, { id: genAutomationId("macro-step"), action: "toggleRepl" }],
      }));
    }
    set((s) => ({ showRepl: !s.showRepl }));
  },
  toggleDebugger: () => {
    set((s) => ({ showDebugger: !s.showDebugger }));
  },
  toggleTerminal: () => {
    set((s) => ({ showTerminal: !s.showTerminal }));
  },
  toggleGitPanel: () => {
    if (get().isMacroRecording && !get().macroPlaybackRunning) {
      set((s) => ({
        currentMacroSteps: [...s.currentMacroSteps, { id: genAutomationId("macro-step"), action: "toggleGitPanel" }],
      }));
    }
    set((s) => ({ showGitPanel: !s.showGitPanel }));
  },
  toggleCollabPanel: () => {
    set((s) => ({ showCollabPanel: !s.showCollabPanel }));
  },
  setVoiceTypingActive: (active: boolean) => {
    set({ voiceTypingActive: active });
  },
  setWorkspaceVar: (name, value) => set((s) => ({ workspaceVars: { ...s.workspaceVars, [name]: value } })),
  deleteWorkspaceVar: (name) => set((s) => {
    const vars = { ...s.workspaceVars };
    delete vars[name];
    return { workspaceVars: vars };
  }),
  togglePortableMode: () => set((s) => ({ portableMode: !s.portableMode })),
  setTabFilterQuery: (q) => set({ tabFilterQuery: q }),
}));

// --- Debounced backlink index rebuild subscriber ---
let backlinkTimer: ReturnType<typeof setTimeout> | null = null;
let prevTabContents: string | null = null;

useAppStore.subscribe((state) => {
  if (!state.initialized) return;
  // Build a cheap fingerprint of tab contents to skip no-op rebuilds
  const fingerprint = state.tabs.map((t) => t.id + ":" + t.content.length + ":" + t.title).join("|");
  if (fingerprint === prevTabContents) return;
  prevTabContents = fingerprint;
  if (backlinkTimer) clearTimeout(backlinkTimer);
  backlinkTimer = setTimeout(() => {
    state.rebuildBacklinks();
  }, 500);
});

// --- Debounced localStorage persistence subscriber ---
let localStorageTimer: ReturnType<typeof setTimeout> | null = null;
const LS_KEY = "fluxslate-localstorage-backup";

useAppStore.subscribe((state) => {
  if (!state.initialized) return;
  if (localStorageTimer) clearTimeout(localStorageTimer);
  localStorageTimer = setTimeout(() => {
    try {
      const payload = {
        tabs: state.tabs,
        activeTabId: state.activeTabId,
        settings: state.settings,
        recentFiles: state.recentFiles,
        projectRoot: state.projectRoot,
        projectExpandedPaths: state.projectExpandedPaths,
        macros: state.macros,
        workspaceProfiles: state.workspaceProfiles,
      };
      localStorage.setItem(LS_KEY, JSON.stringify(payload));
    } catch {
      // Non-fatal — localStorage may be full or unavailable
    }
  }, 2000);
});
