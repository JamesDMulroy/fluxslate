import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "./lib/safeTauri";
import type { Editor as TiptapEditor } from "@tiptap/react";
import { Editor, type WorkspaceEditorHandle } from "./components/Editor";
import { RichWorkspaceEditor } from "./components/RichWorkspaceEditor";
import { FileTree } from "./components/FileTree";
import { Outline } from "./components/Outline";
import { QuickOpen } from "./components/QuickOpen";
import { Tabs } from "./components/Tabs";
import { StatusBar } from "./components/StatusBar";
import { createDefaultNote, useWorkspaceStore } from "./store/workspaceSlice";
import { useAppStore } from "./store/appStore";
import { initWorkspaceApiBridge } from "./api/workspaceBridge";
import Welcome from "./components/Welcome";
const SessionsPanel = lazy(() => import("./components/SessionsPanel").then((module) => ({ default: module.SessionsPanel })));
const AccountPanel = lazy(() => import("./components/AccountPanel"));
const FindInFilesPanel = lazy(() => import("./components/FindInFilesPanel").then((module) => ({ default: module.FindInFilesPanel })));
const MacroPanel = lazy(() => import("./components/MacroPanel").then((module) => ({ default: module.MacroPanel })));
import { useMacroStore } from "./store/macroStore";
import { isUserEditTransaction, recordedFragmentFromStepJSON, type StepJsonLike } from "./lib/macros";
import type { Transaction } from "@tiptap/pm/state";
import { selectMatchInEditor } from "./lib/editorSearch";
import { FileSearch, Focus, Layers, Repeat } from "./lib/icons";
import { FileNoticeBar } from "./components/FileNoticeBar";
import { Help } from "./components/Help";

/** Note/Document files use the rich product editor; code files use the code Editor. */
const isRichKind = (kind: string) => kind === "markdown" || kind === "text";

function shouldSkipWelcome(): boolean {
  if (typeof window === "undefined") return true;
  const q = window.location.search;
  return (
    q.includes("started") ||
    q.includes("editor") ||
    // Key must match workspaceSlice ROOT_STORAGE_KEY ("fluxslate.workspace.root").
    !!localStorage.getItem("fluxslate.workspace.root") ||
    !!localStorage.getItem("fluxslate-onboarded")
  );
}

export default function App() {
  // Welcome — default landing per Visual Diversity Mandate.
  // Hook-safe: gate computed once at mount.
  const [showWelcome, setShowWelcome] = useState<boolean>(() => !shouldSkipWelcome());

  const {
    activeTabId,
    error,
    findInFilesOpen,
    findReplaceOpen,
    focusMode,
    initialize,
    initialized,
    loading,
    setFocusMode,
    toggleFocusMode,
    openFile,
    openWorkspace,
    quickOpenOpen,
    quickOpenQuery,
    rootPath,
    saveActiveTab,
    saveAllTabs,
    setActiveTab,
    setFindInFilesOpen,
    setFindReplaceOpen,
    setQuickOpenOpen,
    setQuickOpenQuery,
    tabs,
    tree,
    updateTabCaret,
    updateTabContent,
    updateTabOutline,
    closeTab,
    createFile,
    createFolder,
    deleteEntry,
    moveEntry,
    refreshTree,
    renameEntry,
  } = useWorkspaceStore();

  const editorRefs = useRef<Record<string, WorkspaceEditorHandle | null>>({});

  // Macro recorder panel state (macroStore is the feature's dedicated slice).
  const macroPanelOpen = useMacroStore((s) => s.panelOpen);
  const setMacroPanelOpen = useMacroStore((s) => s.setPanelOpen);
  const macroRecording = useMacroStore((s) => s.recording);

  const activeTab = useMemo(() => tabs.find((tab) => tab.id === activeTabId) ?? null, [activeTabId, tabs]);
  const activeIsRich = !!activeTab && isRichKind(activeTab.kind);
  // Mirror tab's docMode lives in the appStore (RichEditor reads it there).
  const activeMirrorExists = useAppStore((s) => s.tabs.some((t) => t.id === activeTabId));
  const activeDocMode = useAppStore((s) => s.tabs.find((t) => t.id === activeTabId)?.docMode ?? "note");
  const showHelp = useAppStore((s) => s.showHelp);
  const updateDocSettings = useAppStore((s) => s.updateDocSettings);

  // Secondary header actions collapse into a tidy overflow (⋯) so the toolbar
  // reads as a calm writing environment, not app plumbing. Menu items keep the
  // same accessible names (New note / Undo / Redo / Find / replace / etc.) so
  // every action stays reachable by keyboard, screen reader, and E2E.
  const [moreOpen, setMoreOpen] = useState(false);
  // About FluxSlate panel.
  const [accountOpen, setAccountOpen] = useState(false);
  // Named-session manager (save/switch/rename/delete workspace snapshots).
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const moreTriggerRef = useRef<HTMLButtonElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void initialize();
    // Hydrate the rich-product appStore (settings, folders, templates) so the
    // RichEditor/FormatToolbar/StatusBar that read it have a populated store.
    // restoreTabs:false skips legacy session-tab restoration — mirror tabs for
    // workspace files are created by RichWorkspaceEditor, so the workspace-driven
    // UI owns the tab model and no session tabs should leak into it.
    void useAppStore.getState().init({ restoreTabs: false });
  }, [initialize]);

  // Keep the appStore's notion of the active tab aligned with the workspace so
  // the StatusBar (which reads appStore.activeTabId) reflects the open file.
  useEffect(() => {
    useAppStore.setState({ activeTabId });
  }, [activeTabId]);

  // Register the workspace REST API bridge so external HTTP callers (api.rs :18425)
  // can drive every UI action against the live workspace store.
  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;
    void initWorkspaceApiBridge().then((unlisten) => {
      if (disposed) unlisten();
      else cleanup = unlisten;
    });
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // F1 opens Help (Help closes itself on Escape or a backdrop click).
      if (event.key === "F1" && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        if (!useAppStore.getState().showHelp) useAppStore.getState().toggleHelp();
        return;
      }
      const primary = event.metaKey || event.ctrlKey;
      if (!primary) return;

      // Ctrl/Cmd+Shift+F — Find in files (cross-tab/cross-file search). Handled
      // BEFORE the plain Ctrl+F find-in-current branch below so the two never
      // collide (that branch does not test shiftKey). Chord is free at runtime:
      // the only reference to Ctrl+Shift+F is dead config in keyboardShortcuts.ts
      // (no live handler consumes it).
      if (event.shiftKey && event.key.toLowerCase() === "f") {
        event.preventDefault();
        useWorkspaceStore.getState().setFindInFilesOpen(true);
        return;
      }

      // Ctrl/Cmd+Shift+M — Macro recorder panel (no other handler binds 'm').
      if (event.shiftKey && event.key.toLowerCase() === "m") {
        event.preventDefault();
        useMacroStore.getState().setPanelOpen(true);
        return;
      }

      // Ctrl/Cmd+Shift+E — Suggesting mode, the same action as the Review button
      // (FormatToolbar "Toggle Suggesting Mode (Ctrl+Shift+E)"); rich tabs only.
      if (event.shiftKey && event.key.toLowerCase() === "e") {
        const id = useWorkspaceStore.getState().activeTabId;
        if (id && useAppStore.getState().tabs.some((t) => t.id === id)) {
          event.preventDefault();
          useAppStore.getState().toggleSuggestingMode(id);
        }
        return;
      }

      if (event.key.toLowerCase() === "p") {
        event.preventDefault();
        setQuickOpenOpen(true);
        return;
      }

      if (event.key.toLowerCase() === "s") {
        event.preventDefault();
        void saveActiveTab();
        return;
      }

      // Undo/redo/find for code tabs go through the code-editor handle. Rich
      // tabs let TipTap own Ctrl+Z/Y/F natively, so don't intercept those here.
      const handle = activeTabId ? editorRefs.current[activeTabId] : null;
      const codeActive = !!handle && !activeIsRich;

      if (event.key.toLowerCase() === "f" || event.key.toLowerCase() === "h") {
        if (codeActive) {
          event.preventDefault();
          setFindReplaceOpen(true);
        } else if (activeIsRich) {
          // Rich tabs render FindReplaceBar off appStore.showFindReplace (RichEditor),
          // a separate state from the code path's workspace findReplaceOpen. TipTap has
          // no native find UI, so without this Ctrl+F is a no-op on note/markdown tabs.
          event.preventDefault();
          if (!useAppStore.getState().showFindReplace) useAppStore.getState().toggleFindReplace();
        }
        return;
      }

      if (event.key.toLowerCase() === "z") {
        if (!codeActive) return;
        event.preventDefault();
        if (event.shiftKey) {
          handle?.redo();
        } else {
          handle?.undo();
        }
        return;
      }

      if (event.key.toLowerCase() === "y") {
        if (!codeActive) return;
        event.preventDefault();
        handle?.redo();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTabId, activeIsRich, saveActiveTab, setFindReplaceOpen, setQuickOpenOpen]);

  // Focus mode: F11 toggles distraction-free writing (this is the app's own
  // reserved "Focus Mode" chord, keyboardShortcuts.ts; NOT Ctrl+Shift+F, which is
  // reserved for find-in-files). Esc exits — but only when no overlay is open, so
  // Escape still closes Quick open / Account / Sessions / the overflow menu first.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "F11") {
        event.preventDefault();
        toggleFocusMode();
        return;
      }
      if (
        event.key === "Escape" &&
        focusMode &&
        !quickOpenOpen &&
        !accountOpen &&
        !sessionsOpen &&
        !moreOpen &&
        !findInFilesOpen &&
        !macroPanelOpen
      ) {
        setFocusMode(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusMode, toggleFocusMode, setFocusMode, quickOpenOpen, accountOpen, sessionsOpen, moreOpen, findInFilesOpen, macroPanelOpen]);

  // Dismiss the overflow menu on outside-click or Escape.
  useEffect(() => {
    if (!moreOpen) return;
    const onDocMouseDown = (event: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) setMoreOpen(false);
    };
    const onEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMoreOpen(false);
        moreTriggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onEsc);
    };
  }, [moreOpen]);

  // Move focus into the overflow menu (first enabled item) when it opens, so
  // keyboard users land inside the disclosure. Focus returns to the trigger on
  // Escape (handled above); outside-click moves focus to the clicked target.
  useEffect(() => {
    if (!moreOpen) return;
    moreMenuRef.current
      ?.querySelector<HTMLButtonElement>("button:not([disabled])")
      ?.focus();
  }, [moreOpen]);

  const handleOpenFolder = async () => {
    try {
      const folder = await invoke<string | null>("fs_pick_workspace");
      if (folder) await openWorkspace(folder);
    } catch (err) {
      // Folder picker requires the Tauri runtime; no-op outside the desktop shell.
      console.warn("Open folder unavailable:", err);
    }
  };

  // Export the active rich document as PDF.
  const handleExportPdf = async () => {
    setMoreOpen(false);
    const appTab = useAppStore.getState().tabs.find((t) => t.id === activeTabId);
    if (!appTab) return;
    try {
      const { exportToPDF } = await import("./lib/pdfExport");
      await exportToPDF(appTab);
    } catch (err) {
      console.error("PDF export failed:", err);
    }
  };

  const handleSelectOutline = (position: number) => {
    if (!activeTabId) return;
    editorRefs.current[activeTabId]?.setCaret(position);
    editorRefs.current[activeTabId]?.focus();
  };

  // Stable accessor for the live editor of the active tab — used by the Macro
  // recorder (attach a transaction listener / replay) via the exposed handle.
  const activeTabIdRef = useRef<string | null>(activeTabId);
  activeTabIdRef.current = activeTabId;
  const getActiveEditor = useCallback((): TiptapEditor | null => {
    const id = activeTabIdRef.current;
    if (!id) return null;
    return editorRefs.current[id]?.getEditor?.() ?? null;
  }, []);

  // Open a find-in-files result and jump to the match. openFile is async and the
  // target editor mounts a tick later, so we poll the handle briefly, then select
  // the Nth occurrence of the query in that editor (see selectMatchInEditor).
  const handleOpenSearchResult = async (
    path: string,
    query: string,
    matchIndex: number,
    opts: { caseSensitive: boolean; wholeWord: boolean },
  ) => {
    await openFile(path);
    const started = Date.now();
    const tryJump = () => {
      const editor = editorRefs.current[path]?.getEditor?.();
      if (editor) {
        selectMatchInEditor(editor, query, matchIndex, opts);
        // The code/rich editors restore the persisted caret on a single
        // requestAnimationFrame when a tab becomes active (Editor.tsx active-focus
        // effect), which collapses this selection. That rAF is scheduled by a React
        // commit whose exact frame we can't observe without touching the frozen
        // editor, so instead of guessing one wall-clock delay we re-apply on each
        // animation frame — but only when the selection has been collapsed — for a
        // small bounded window. This self-corrects regardless of which rAF wins and
        // no-ops once the selection is stable (the editor's restore fires only once).
        let frame = 0;
        const keepSelected = () => {
          const ed = editorRefs.current[path]?.getEditor?.();
          if (ed && ed.state.selection.empty) {
            selectMatchInEditor(ed, query, matchIndex, opts);
          }
          if (frame++ < 8) requestAnimationFrame(keepSelected);
        };
        requestAnimationFrame(keepSelected);
        return;
      }
      if (Date.now() - started < 2000) requestAnimationFrame(tryJump);
    };
    requestAnimationFrame(tryJump);
  };

  // Macro capture: while recording, listen to the active editor's transaction
  // stream and record inserted text (and block/line breaks). Lives at App level
  // (always mounted) so a record session survives opening/closing the (non-modal)
  // Macro panel. Purely additive — reads step JSON the editor already emits; never
  // mutates it. `activeTabId` is in the deps so the listener RE-ATTACHES to the new
  // editor when the user switches tabs mid-recording: editors stay mounted (hidden),
  // so without this the capture would keep listening to the old tab and silently
  // drop everything typed into the newly-active one.
  useEffect(() => {
    if (!macroRecording) return;
    const editor = getActiveEditor();
    if (!editor) return;
    const append = useMacroStore.getState().appendFragment;
    const handler = ({ transaction }: { transaction: Transaction }) => {
      if (!isUserEditTransaction(transaction)) return;
      for (const step of transaction.steps) {
        const fragment = recordedFragmentFromStepJSON(step.toJSON() as StepJsonLike);
        if (fragment) append(fragment);
      }
    };
    editor.on("transaction", handler);
    return () => {
      editor.off("transaction", handler);
    };
  }, [macroRecording, activeTabId, getActiveEditor]);

  if (showWelcome) {
    return (
      <Welcome
        onStart={(kind) => {
          try { localStorage.setItem("fluxslate-onboarded", "1"); } catch { /* non-persistent context */ }
          setShowWelcome(false);
          // Every CTA must do something — no kind may fall through to a no-op
          // (the dead-end class this fix exists to eliminate). "new-entry" creates
          // a note when a workspace exists, otherwise prompts for one; "import" (and
          // the empty-shelf prompt) open the folder picker — the required first step
          // to write when there's no workspace yet.
          if (kind === "new-entry" && rootPath) {
            void createDefaultNote();
          } else if (!rootPath) {
            void handleOpenFolder();
          } else if (kind === "import") {
            void handleOpenFolder();
          }
        }}
        onOpenRecent={(entry) => {
          // A real recent shelf row: re-open the workspace it lives in, then the
          // file itself. openFile reads through the Tauri fs bridge, so guard it for
          // the no-desktop-shell case (graceful degradation, no unhandled rejection).
          try { localStorage.setItem("fluxslate-onboarded", "1"); } catch { /* non-persistent context */ }
          setShowWelcome(false);
          void (async () => {
            try {
              await openWorkspace(entry.root);
              if (entry.path !== entry.root) await openFile(entry.path);
            } catch (err) {
              // Stale/deleted recent root or no desktop shell — degrade gracefully.
              console.warn("Open recent unavailable:", err);
            }
          })();
        }}
      />
    );
  }

  return (
    <div
      className={`flex h-screen flex-col bg-[var(--fp-bg)] text-[var(--fp-text)]${focusMode ? " is-focus-mode" : ""}`}
      data-focus-mode={focusMode ? "on" : "off"}
    >
      <FileNoticeBar />
      <header className="editor-header px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Brand — set in the same display serif as the landing page */}
          <div className="mr-4">
            <div className="text-[10px] uppercase tracking-[0.4em] text-fp-text-muted">FluxSlate</div>
            <div className="editor-wordmark text-[19px] leading-tight text-fp-text">A commonplace book</div>
          </div>

          {/* Primary workspace actions */}
          <button className="editor-btn" onClick={() => void handleOpenFolder()}>
            Open folder
          </button>
          <button
            className="editor-btn"
            disabled={!rootPath}
            onClick={() => void createDefaultNote()}
          >
            New note
          </button>

          {/* Document context — mode toggle, visually separated from app actions */}
          {activeIsRich && activeTabId ? (
            <>
              <div className="editor-divider" aria-hidden />
              <div className="editor-segment" role="group" aria-label="Layout mode">
                <button
                  className={activeDocMode !== "doc" ? "is-active" : ""}
                  aria-pressed={activeDocMode !== "doc"}
                  onClick={() => updateDocSettings(activeTabId, { docMode: "note" })}
                  title="Freeform note layout"
                >
                  Note
                </button>
                <button
                  className={activeDocMode === "doc" ? "is-active" : ""}
                  aria-pressed={activeDocMode === "doc"}
                  onClick={() =>
                    updateDocSettings(activeTabId, {
                      docMode: "doc",
                      pageSize: useAppStore.getState().settings.defaultPageSize,
                      marginTop: useAppStore.getState().settings.defaultMarginTop,
                      marginBottom: useAppStore.getState().settings.defaultMarginBottom,
                      marginLeft: useAppStore.getState().settings.defaultMarginLeft,
                      marginRight: useAppStore.getState().settings.defaultMarginRight,
                    })
                  }
                  title="Page-aware document layout"
                >
                  Document
                </button>
              </div>
            </>
          ) : null}

          {/* Right cluster: folder path, Save (primary), overflow */}
          <div className="ml-auto flex items-center gap-2.5">
            {rootPath ? (
              <div className="hidden max-w-[280px] truncate text-xs text-fp-text-muted md:block" title={rootPath}>
                {rootPath}
              </div>
            ) : null}
            <button
              className="editor-btn editor-btn--primary"
              disabled={!activeTab}
              onClick={() => void saveActiveTab()}
            >
              Save
            </button>

            {/* Find in files — cross-tab / cross-file search (Ctrl+Shift+F). */}
            <button
              className="editor-btn editor-btn--icon"
              data-testid="find-in-files-open"
              aria-label="Find in files"
              title="Find in files (Ctrl+Shift+F)"
              disabled={!rootPath}
              onClick={() => setFindInFilesOpen(true)}
            >
              <FileSearch size={16} aria-hidden />
            </button>

            {/* Macros — record & replay editor insertions (Ctrl+Shift+M). */}
            <button
              className={`editor-btn editor-btn--icon${macroPanelOpen ? " is-active" : ""}`}
              data-testid="macro-open"
              aria-label="Macros"
              title="Macros (Ctrl+Shift+M)"
              onClick={() => setMacroPanelOpen(true)}
            >
              <Repeat size={16} aria-hidden />
            </button>

            {/* Named sessions — save/restore workspace snapshots. */}
            <button
              className="editor-btn editor-btn--icon"
              data-testid="sessions-open"
              aria-label="Sessions"
              title="Sessions"
              disabled={!rootPath}
              onClick={() => setSessionsOpen(true)}
            >
              <Layers size={16} aria-hidden />
            </button>

            {/* Focus mode — distraction-free writing (F11). */}
            <button
              className={`editor-btn editor-btn--icon${focusMode ? " is-active" : ""}`}
              data-testid="focus-mode-toggle"
              aria-label="Focus mode"
              aria-pressed={focusMode}
              title="Focus mode (F11)"
              onClick={() => toggleFocusMode()}
            >
              <Focus size={16} aria-hidden />
            </button>

            {/* About FluxSlate entry point. */}
            <button
              className="editor-btn"
              aria-label="About FluxSlate"
              title="About FluxSlate"
              onClick={() => setAccountOpen(true)}
            >
              <span>About</span>
            </button>

            <div className="relative" ref={moreRef}>
              <button
                ref={moreTriggerRef}
                className={`editor-btn editor-btn--icon${moreOpen ? " is-active" : ""}`}
                aria-label="More actions"
                aria-haspopup="true"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((v) => !v)}
                title="More actions"
              >
                <span aria-hidden className="text-lg leading-none">⋯</span>
              </button>
              {moreOpen ? (
                <div className="editor-menu" ref={moreMenuRef}>
                  <button
                    className="editor-menu-item"
                    disabled={!activeTab}
                    onClick={() => {
                      // Rich tabs use appStore.showFindReplace (RichEditor); code tabs use the
                      // workspace findReplaceOpen (Editor). Route to the one the active tab reads.
                      if (activeIsRich) useAppStore.getState().toggleFindReplace();
                      else setFindReplaceOpen(!findReplaceOpen);
                      setMoreOpen(false);
                    }}
                  >
                    <span>Find / replace</span><span aria-hidden className="editor-menu-kbd">Ctrl F</span>
                  </button>
                  <button
                    className="editor-menu-item"
                    disabled={!rootPath}
                    onClick={() => { setQuickOpenOpen(true); setMoreOpen(false); }}
                  >
                    <span>Quick open</span><span aria-hidden className="editor-menu-kbd">Ctrl P</span>
                  </button>
                  <div className="editor-menu-sep" aria-hidden />
                  <button
                    className="editor-menu-item"
                    disabled={!activeTab}
                    onClick={() => { if (activeTab) editorRefs.current[activeTab.id]?.undo(); setMoreOpen(false); }}
                  >
                    <span>Undo</span><span aria-hidden className="editor-menu-kbd">Ctrl Z</span>
                  </button>
                  <button
                    className="editor-menu-item"
                    disabled={!activeTab}
                    onClick={() => { if (activeTab) editorRefs.current[activeTab.id]?.redo(); setMoreOpen(false); }}
                  >
                    <span>Redo</span><span aria-hidden className="editor-menu-kbd">Ctrl Y</span>
                  </button>
                  <div className="editor-menu-sep" aria-hidden />
                  <button
                    className="editor-menu-item"
                    disabled={tabs.every((tab) => !tab.dirty)}
                    onClick={() => { void saveAllTabs(); setMoreOpen(false); }}
                  >
                    <span>Save all</span>
                  </button>
                  <button
                    className="editor-menu-item"
                    disabled={!rootPath}
                    onClick={() => { void refreshTree(); setMoreOpen(false); }}
                  >
                    <span>Refresh tree</span>
                  </button>
                  <div className="editor-menu-sep" aria-hidden />
                  <button
                    className="editor-menu-item"
                    disabled={!activeIsRich || !activeMirrorExists}
                    onClick={() => void handleExportPdf()}
                  >
                    <span>Export PDF</span>
                  </button>
                  <div className="editor-menu-sep" aria-hidden />
                  <button
                    className="editor-menu-item"
                    onClick={() => { setMoreOpen(false); useAppStore.getState().toggleHelp(); }}
                  >
                    <span>Help (F1)</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      {error ? <div className="border-b border-rose-500/30 bg-rose-500/10 px-5 py-3 text-sm text-rose-200">{error}</div> : null}
      {showHelp ? <Help /> : null}

      <div className="flex min-h-0 flex-1">
        {/* Focus mode hides the file tree to center the manuscript column. The
            tree stays MOUNTED (only display:none via .fs-focus-hidden) so its
            local expand/collapse state survives toggling focus on/off. */}
        <div className={focusMode ? "fs-focus-hidden" : undefined} data-testid="filetree-mount">
          <FileTree
            activePath={activeTab?.path ?? null}
            onCreateFile={(parentPath, name) => void createFile(parentPath, name)}
            onCreateFolder={(parentPath, name) => void createFolder(parentPath, name)}
            onDeleteEntry={(path) => void deleteEntry(path)}
            onMoveEntry={(sourcePath, targetDirectoryPath) => void moveEntry(sourcePath, targetDirectoryPath)}
            onOpenFile={(path) => void openFile(path)}
            onRenameEntry={(path, nextName) => void renameEntry(path, nextName)}
            rootPath={rootPath}
            tree={tree}
          />
        </div>

        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          <Tabs
            activeTabId={activeTabId}
            onCloseTab={(tabId) => void closeTab(tabId)}
            onSelectTab={setActiveTab}
            tabs={tabs}
          />

          <div className="flex min-h-0 flex-1 flex-col bg-fp-bg">
            {!initialized || loading ? (
              <div className="flex flex-1 items-center justify-center text-fp-text-muted">Loading local workspace…</div>
            ) : null}

            {initialized && !loading && !rootPath ? (
              <div className="flex flex-1 items-center justify-center px-6">
                <div className="max-w-xl rounded-3xl border border-fp-border bg-fp-bg-secondary/70 p-8 text-center">
                  <div className="text-[10px] uppercase tracking-[0.4em] text-fp-text-muted">Editor-first workspace</div>
                  <h1 className="editor-wordmark mt-3 text-4xl text-fp-text">Notes, documents, markdown, and code in one local workspace.</h1>
                  <p className="mt-4 text-sm leading-7 text-fp-text-secondary">
                    FluxSlate keeps everything on your disk — private by default. Open a folder to get file tabs,
                    quick open, outline, and multi-document editing, no cloud required.
                  </p>
                  <button
                    className="editor-btn editor-btn--primary mt-6 px-5 py-3 text-sm"
                    onClick={() => void handleOpenFolder()}
                  >
                    Choose workspace folder
                  </button>
                </div>
              </div>
            ) : null}

            {initialized && !loading && rootPath && tabs.length === 0 ? (
              <div className="flex flex-1 items-center justify-center px-6">
                <div className="max-w-lg text-center">
                  <div className="text-sm text-fp-text-muted">Open a file from the tree or create a new note.</div>
                  <div className="mt-5 flex items-center justify-center gap-3">
                    <button
                      className="editor-btn"
                      onClick={() => void createDefaultNote()}
                    >
                      Create note
                    </button>
                    <button
                      className="editor-btn"
                      onClick={() => setQuickOpenOpen(true)}
                    >
                      Quick open
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {rootPath && tabs.length > 0 ? (
              <div className="flex min-h-0 flex-1">
                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                  {/* Code tabs stay mounted (cheap CodeMirror state); only the
                      active one is shown. Rich tabs (heavy TipTap + per-tab Yjz
                      doc + appStore mirror) mount only while active to keep the
                      store-bridge lifecycle one-to-one with the visible tab. */}
                  {tabs
                    .filter((tab) => tab.kind === "code")
                    .map((tab) => (
                      <Editor
                        key={tab.id}
                        ref={(handle) => {
                          editorRefs.current[tab.id] = handle;
                        }}
                        active={tab.id === activeTabId}
                        onCaretChange={updateTabCaret}
                        onCloseFindReplace={() => setFindReplaceOpen(false)}
                        onContentChange={updateTabContent}
                        onOutlineChange={updateTabOutline}
                        showFindReplace={findReplaceOpen && tab.id === activeTabId}
                        tab={tab}
                      />
                    ))}
                  {activeTab && isRichKind(activeTab.kind) ? (
                    <RichWorkspaceEditor
                      key={activeTab.id}
                      tab={activeTab}
                      ref={(handle) => {
                        editorRefs.current[activeTab.id] = handle;
                      }}
                    />
                  ) : null}
                </div>
                {/* Focus mode hides the outline rail too. */}
                {!focusMode ? (
                  <Outline items={activeTab?.outline ?? []} onSelect={handleSelectOutline} />
                ) : null}
              </div>
            ) : null}
          </div>
        </section>
      </div>

      {/* Rich-product status bar (word count, doc/note mode, language) for rich
          tabs (which keep an appStore mirror); a workspace-only bar (dirty state,
          encoding, line endings) for code tabs, which have no mirror. All hooks
          sit above StatusBar's early returns, so either branch is hook-safe. */}
      {rootPath && activeTab ? <StatusBar /> : null}

      <Suspense fallback={<div className="p-3 text-sm text-fp-text-muted">Loading…</div>}>
        {accountOpen ? <AccountPanel onClose={() => setAccountOpen(false)} /> : null}

        {sessionsOpen ? <SessionsPanel onClose={() => setSessionsOpen(false)} /> : null}

      {quickOpenOpen ? (
        <QuickOpen
          onClose={() => {
            setQuickOpenOpen(false);
            setQuickOpenQuery("");
          }}
          onOpen={(path) => void openFile(path)}
          query={quickOpenQuery}
          rootPath={rootPath}
          setQuery={setQuickOpenQuery}
          tree={tree}
        />
      ) : null}

        {findInFilesOpen ? (
        <FindInFilesPanel
          onClose={() => setFindInFilesOpen(false)}
          rootPath={rootPath}
          tree={tree}
          openTabs={tabs.map((tab) => ({ path: tab.path, content: tab.content }))}
          onOpenResult={handleOpenSearchResult}
        />
        ) : null}

        {macroPanelOpen ? (
        <MacroPanel onClose={() => setMacroPanelOpen(false)} getActiveEditor={getActiveEditor} />
        ) : null}
      </Suspense>
    </div>
  );
}
