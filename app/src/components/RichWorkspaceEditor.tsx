import { forwardRef, useEffect, useMemo, useRef } from "react";
import { RichEditor, type RichContentFormat } from "./RichEditor";
import type { WorkspaceEditorHandle } from "./Editor";
import { useAppStore } from "../store/appStore";
import { useWorkspaceStore, type WorkspaceTab } from "../store/workspaceSlice";

/**
 * Bridges a disk-backed workspace tab (workspaceSlice) onto the rich-product
 * editor (RichEditor), which is wired to the feature-rich appStore.
 *
 * RichEditor reads `useAppStore().tabs.find(t => t.id === tabId)` for docMode,
 * page size, margins, typography, folders, comments, etc. — so for every
 * workspace tab we render in rich mode we maintain a *mirror* appStore tab with
 * the SAME id. The mirror holds presentation/doc state; the workspace tab
 * remains the source of truth for on-disk content.
 *
 * Content flow (echo-guarded both directions):
 *   disk → workspaceSlice.tab.content → RichEditor `content` prop
 *   RichEditor onUpdate → appStore.updateContent(mirror) → here → workspaceSlice.updateTabContent → disk
 */
export const RichWorkspaceEditor = forwardRef<WorkspaceEditorHandle, { tab: WorkspaceTab }>(function RichWorkspaceEditor({ tab }, ref) {
  const tabId = tab.id;
  const updateTabContent = useWorkspaceStore((s) => s.updateTabContent);

  // Last content we *pushed into* workspaceSlice, to avoid echoing it back out
  // (mirrors RichEditor's own lastSentContentRef discipline).
  const lastRelayedToWorkspaceRef = useRef<string>(tab.content);
  // Last content we *seeded into* the mirror appStore tab, so a workspace-side
  // change (e.g. external reload) re-seeds the mirror without ping-ponging.
  const lastSeededRef = useRef<string | null>(null);

  // Doc mode is inferred from the file: an .fxd/.fpd native doc that declares
  // docMode "doc" opens page-aware; everything else opens as a freeform note.
  const initialDocMode = useMemo<"doc" | "note">(() => {
    try {
      const parsed = JSON.parse(tab.content) as { docMode?: string };
      return parsed?.docMode === "doc" ? "doc" : "note";
    } catch {
      return "note";
    }
  }, [tab.content]);

  // The on-disk content format this tab round-trips in. Markdown tabs are known
  // by kind. Everything else is sniffed once at mount: parseable JSON is a
  // native .fxd/.fpd document (keep it as JSON — unchanged behavior), anything
  // else is plain text. Stable for the tab's lifetime (id never changes).
  const contentFormat = useMemo<RichContentFormat>(() => {
    if (tab.kind === "markdown") return "markdown";
    try {
      JSON.parse(tab.content);
      return "json";
    } catch {
      return "text";
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ensure a mirror appStore tab exists for this workspace tab id.
  useEffect(() => {
    const app = useAppStore.getState();
    const existing = app.tabs.find((t) => t.id === tabId);
    if (existing) return;

    const settings = app.settings;
    const mirror = {
      id: tabId,
      title: tab.name,
      filePath: tab.path,
      content: tab.content,
      savedContent: tab.content,
      language: "fluxslate" as const,
      viewMode: "edit" as const,
      cursorLine: 1,
      cursorCol: 1,
      docMode: initialDocMode,
      documentLanguage: settings.spellCheckLanguage ?? "en-US",
      textDirection: "ltr" as const,
      noteFontFamily: settings.noteFontFamily,
      noteFontSize: settings.noteFontSize,
      lineHeight: settings.lineHeight,
      paragraphSpacing: settings.paragraphSpacing,
      pageWidth: settings.pageWidth,
      pagePaddingX: settings.pagePaddingX,
      pagePaddingY: settings.pagePaddingY,
      firstLineIndent: settings.firstLineIndent,
      ...(initialDocMode === "doc"
        ? {
            pageSize: settings.defaultPageSize,
            marginTop: settings.defaultMarginTop,
            marginBottom: settings.defaultMarginBottom,
            marginLeft: settings.defaultMarginLeft,
            marginRight: settings.defaultMarginRight,
          }
        : {}),
    };
    lastSeededRef.current = tab.content;
    useAppStore.setState((s) => ({ tabs: [...s.tabs, mirror] }));
    // Mount-time seed only — id is stable for the lifetime of the workspace tab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabId]);

  // Tear down the mirror appStore tab when this workspace tab unmounts/closes.
  useEffect(() => {
    return () => {
      useAppStore.setState((s) => ({ tabs: s.tabs.filter((t) => t.id !== tabId) }));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabId]);

  // Relay mirror content changes (RichEditor → appStore) back into the
  // workspace store so they persist to disk. Echo-guarded against our own seeds.
  useEffect(() => {
    const unsub = useAppStore.subscribe((state, prev) => {
      const cur = state.tabs.find((t) => t.id === tabId);
      const old = prev.tabs.find((t) => t.id === tabId);
      if (!cur || cur.content === old?.content) return;
      if (cur.content === lastRelayedToWorkspaceRef.current) return;
      if (cur.content === lastSeededRef.current) return; // our own seed echo
      lastRelayedToWorkspaceRef.current = cur.content;
      updateTabContent(tabId, cur.content);
    });
    return unsub;
  }, [tabId, updateTabContent]);

  // Workspace content prop fed straight into RichEditor; RichEditor guards its
  // own echo via lastSentContentRef. We pass tab.content so external reloads
  // (open file, session restore) flow into the editor.
  return <RichEditor tabId={tabId} content={tab.content} contentFormat={contentFormat} ref={ref} />;
});
