import { useEffect, useRef, useMemo, useCallback, useState, forwardRef, useImperativeHandle } from "react";
import { createPortal } from "react-dom";
import { FindReplaceBar } from "./FindReplaceBar";
import type { WorkspaceEditorHandle } from "./Editor";
import { ContextMenu } from "./ContextMenu";
import type { ContextMenuItem } from "./ContextMenu";
import { useEditor, EditorContent } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { clipFromHtml } from "../lib/webClipper";
import Underline from "@tiptap/extension-underline";
import { TextStyle } from "@tiptap/extension-text-style";
import FontFamily from "@tiptap/extension-font-family";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { AlignedTableCell, AlignedTableHeader } from "../lib/tableCellAlign";
import { RemoteAwareImage, isRemoteSrc, isRemoteAllowedFor, allowRemoteFor, classifyImageSrc } from "../lib/remoteImages";
const coverResolvesToHttp = (src: string): boolean => /^http:\/\//i.test(src) || src.startsWith("//");

export function coverBlockedNotice(cover: string, allowed: boolean): string | null {
  const src = cover.trim();
  const kind = src ? classifyImageSrc(src) : "neither";
  if (kind !== "remote" || !allowed || !coverResolvesToHttp(src)) return null;
  try {
    const url = new URL(src.startsWith("//") ? `http:${src}` : src);
    return `Image from ${url.host} cannot be shown here`;
  } catch {
    return "Image from remote host cannot be shown here";
  }
}

export function coverImageStyle(cover: string, allowed: boolean): React.CSSProperties {
  const src = cover.trim();
  const kind = src ? classifyImageSrc(src) : "neither";
  const resolvesToHttp = coverResolvesToHttp(src);
  if (kind === "neither" || (kind === "remote" && (!allowed || resolvesToHttp))) return {};
  return { backgroundImage: `url("${src.replace(/["\\\n\r]/g, "")}")`, backgroundSize: "cover", backgroundPosition: "center" };
}
import { Color } from "@tiptap/extension-color";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";
import { FontSize } from "../lib/fontSizeExtension";
import { PageBreakExtension } from "../lib/pageBreakPlugin";
import { SectionBreakExtension } from "../lib/sectionBreakExtension";
import type { PageBreakStorage } from "../lib/pageBreakPlugin";
import { EquationExtension } from "../lib/equationExtension";
import { ColumnsExtension } from "../lib/columnsExtension";
import { SmartChipExtension } from "../lib/smartChipExtension";
import { MergeFieldExtension } from "../lib/mergeFieldExtension";
import { CalloutExtension } from "../lib/calloutExtension";
import { ToggleExtension } from "../lib/toggleExtension";
import { CommentMarkExtension } from "../lib/commentsExtension";
import { SuggestedEditExtension } from "../lib/suggestedEditExtension";
import { FootnoteExtension } from "../lib/footnoteExtension";
import { TableOfContentsExtension } from "../lib/tocExtension";
import { CitationExtension, BibliographyExtension } from "../lib/citationExtension";
import { VideoExtension, AudioExtension } from "../lib/mediaExtensions";
import { EmbedBlockExtension, BookmarkBlockExtension, FileAttachmentExtension, AudioRecordingExtension } from "../lib/advancedBlocks";
import { WikiLinkPreview } from "./WikiLinkPreview";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { Extension } from "@tiptap/core";
import { AutoCorrectEngine } from "../lib/autocorrect";
import Collaboration from "@tiptap/extension-collaboration";
import * as Y from "yjs";
import { generateRoomId, isCollabServerAvailable } from "../lib/collabClient";
import { invoke } from "@tauri-apps/api/core";

/**
 * Mutable awareness proxy — delegates to a real Yjs awareness object when one
 * is attached. CollaborationCursor grabs the provider reference at extension
 * creation time and cannot be reconfigured, so we proxy through this object.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const createAwarenessProxy = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let _real: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const proxy: any = {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setLocalStateField: (...args: any[]) => _real?.setLocalStateField(...args),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    on: (...args: any[]) => _real?.on(...args),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    off: (...args: any[]) => _real?.off(...args),
    getStates: () => _real?.getStates() ?? new Map(),
    // y-protocols Awareness exposes `states` as a public property; the
    // CollaborationCursor plugin reads `awareness.states` (not getStates())
    // at plugin init, so the proxy must expose it too or it crashes the editor.
    get states() { return _real?.states ?? _real?.getStates?.() ?? new Map(); },
    get clientID() { return _real?.clientID ?? 0; },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    attach(real: any) { _real = real; },
    detach() { _real = null; },
  };
  return proxy;
};
const sharedAwarenessProxy = createAwarenessProxy();
const stubProvider = { awareness: sharedAwarenessProxy } as any;
import { CollabPresence } from "./CollabPresence";
import { CollaborativeEditing } from "./CollaborativeEditing";
import { SuggestingPanel } from "./SuggestingPanel";
import { TrackChanges } from "./TrackChanges";
import type { TrackedChange } from "./TrackChanges";
import { SlashCommandMenu } from "./SlashCommandMenu";
import { FormatToolbar } from "./FormatToolbar";
import { PageIconPicker } from "./PageIconPicker";
import { useAppStore } from "../store/appStore";
import { useWorkspaceStore, type WorkspaceOutlineItem } from "../store/workspaceSlice";
import { markdownToHtml, htmlToMarkdown, textToHtml } from "../lib/markdownRoundtrip";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { PAGE_SIZES, inToPx } from "../types";

/**
 * How `content` is encoded for this tab. Workspace files round-trip in their
 * native on-disk form: markdown tabs stay markdown, text tabs stay plain text,
 * native .fxd/.fpd tabs stay TipTap JSON. The mirror appStore tab and the
 * workspace store therefore both hold the SAME string format, so the existing
 * echo guards keep working without any conversion in RichWorkspaceEditor.
 */
export type RichContentFormat = "json" | "markdown" | "text";

export const richEditorJsonFallback = (content: string): string => textToHtml(content);

export const MAX_IMAGE_INSERT_SIZE = 5 * 1024 * 1024;
export const isOversizedImage = (file: Pick<File, "size">): boolean => file.size > MAX_IMAGE_INSERT_SIZE;

interface RichEditorProps {
  tabId: string;
  content: string;
  contentFormat?: RichContentFormat;
}

/**
 * Walk the document for heading nodes and build the workspace outline. Shape is
 * kept byte-for-byte identical to Editor.tsx's buildOutline so the shared
 * <Outline> panel + handleSelectOutline setCaret path work for rich tabs too.
 */
const buildOutline = (doc: ProseMirrorNode): WorkspaceOutlineItem[] => {
  const outline: WorkspaceOutlineItem[] = [];
  doc.descendants((node, position) => {
    if (node.type.name !== "heading") {
      return true;
    }
    outline.push({
      id: `${position}-${node.attrs.level}`,
      level: Number(node.attrs.level ?? 1),
      position,
      text: node.textContent || "Untitled",
    });
    return true;
  });
  return outline;
};

/** Visual gap between page sheets in pixels */
const PAGE_GAP = 24;

/**
 * Which page sheets to render: the pages intersecting the viewport plus one
 * before and one after. scrollTop/viewportHeight are in unscaled page px,
 * measured from the top of the first page. Always inside 0..pageCount-1.
 */
export function visiblePageRange(
  pageCount: number,
  pageHeight: number,
  gap: number,
  scrollTop: number,
  viewportHeight: number,
): { start: number; end: number } {
  const last = Math.max(0, pageCount - 1);
  const stride = Math.max(1, pageHeight + gap);
  const first = Math.floor(Math.max(0, scrollTop) / stride);
  const lastVisible = Math.floor(Math.max(0, scrollTop + Math.max(0, viewportHeight)) / stride);
  const start = Math.min(last, Math.max(0, first - 1));
  const end = Math.min(last, Math.max(start, lastVisible + 1));
  return { start, end };
}

/** Shared autocorrect engine instance */
const _autocorrectEngine = new AutoCorrectEngine();

/**
 * TipTap extension that runs word-level autocorrect on Space/Enter.
 * Typography extension handles smart quotes/dashes; this handles misspelling corrections.
 */
const AutoCorrectExtension = Extension.create({
  name: "autocorrect",
  addKeyboardShortcuts() {
    const correctLastWord = () => {
      const { state, dispatch } = this.editor.view;
      const { selection, doc } = state;
      const { from } = selection;
      // Find the start of the current word (scan back to whitespace or line start)
      const lineStart = doc.resolve(from).start();
      const textBefore = doc.textBetween(lineStart, from);
      const match = textBefore.match(/(\S+)$/);
      if (!match) return false;
      const word = match[1];
      const correction = _autocorrectEngine.getCorrection(word);
      if (!correction || correction === word) return false;
      // Replace the word
      const wordStart = from - word.length;
      const tr = state.tr.replaceWith(
        wordStart,
        from,
        state.schema.text(correction),
      );
      dispatch(tr);
      return false; // don't consume keypress
    };
    return {
      Space: () => { correctLastWord(); return false; },
      Enter: () => { correctLastWord(); return false; },
    };
  },
});

/** Inline collab start/join controls rendered in the collab toolbar row */
function CollabStartControls({
  onStart,
  onJoin,
  connecting,
}: {
  onStart: () => void;
  onJoin: (roomId: string) => void;
  connecting: boolean;
}) {
  const [joinId, setJoinId] = useState('');
  const [showJoin, setShowJoin] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={onStart}
        disabled={connecting}
        className="px-2 py-0.5 rounded text-xs bg-fp-accent text-white hover:opacity-90 disabled:opacity-50"
      >
        {connecting ? 'Connecting…' : 'Start Collab'}
      </button>
      {showJoin ? (
        <form
          onSubmit={(e) => { e.preventDefault(); if (joinId.trim()) { onJoin(joinId.trim()); setShowJoin(false); } }}
          className="flex items-center gap-1"
        >
          <input
            autoFocus
            value={joinId}
            onChange={(e) => setJoinId(e.target.value)}
            placeholder="Room ID"
            className="px-1.5 py-0.5 rounded text-xs border border-fp-border bg-fp-surface text-fp-text w-24 font-mono uppercase"
          />
          <button type="submit" className="px-1.5 py-0.5 rounded text-xs bg-fp-accent text-white hover:opacity-90">Join</button>
          <button type="button" onClick={() => setShowJoin(false)} className="px-1.5 py-0.5 rounded text-xs text-fp-text-muted hover:text-fp-text">✕</button>
        </form>
      ) : (
        <button
          onClick={() => setShowJoin(true)}
          disabled={connecting}
          className="px-2 py-0.5 rounded text-xs border border-fp-border text-fp-text-muted hover:text-fp-text hover:bg-fp-surface disabled:opacity-50"
        >
          Join Room
        </button>
      )}
    </div>
  );
}

export const RichEditor = forwardRef<WorkspaceEditorHandle, RichEditorProps>(function RichEditor({ tabId, content, contentFormat = "json" }, ref) {
  // Stable across renders for the lifetime of this tab (kind never changes).
  const formatRef = useRef<RichContentFormat>(contentFormat);
  formatRef.current = contentFormat;

  // Serialize the editor into the tab's on-disk format. JSON tabs use the full
  // TipTap document (lossless); markdown/text tabs round-trip to their native
  // textual form so saving never overwrites a .md with a JSON blob.
  const serialize = useCallback((ed: Editor): string => {
    if (formatRef.current === "markdown") return htmlToMarkdown(ed.getHTML());
    if (formatRef.current === "text") return ed.getText({ blockSeparator: "\n\n" });
    return JSON.stringify(ed.getJSON());
  }, []);
  const {
    tabs,
    settings,
    updateContent,
    updateDocSettings,
    spellCheck,
  } = useAppStore();
  const tab = tabs.find((t) => t.id === tabId);
  const isDocMode = tab?.docMode === "doc";
  // A stable 3-digit "folio" for this leaf, derived from the tab id — decorative
  // page-marker texture (the commonplace-book slug line), not a real page number.
  const folioLabel = useMemo(() => {
    let h = 0;
    for (let i = 0; i < tabId.length; i++) h = (h * 31 + tabId.charCodeAt(i)) & 0xffff;
    return String((h % 900) + 100).padStart(3, "0");
  }, [tabId]);
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [addingTag, setAddingTag] = useState(false);
  const [newTag, setNewTag] = useState("");
  const [ctxMenu, setCtxMenu] = useState<{ items: ContextMenuItem[]; x: number; y: number } | null>(null);
  const fontFamily = tab?.noteFontFamily ?? settings.noteFontFamily;
  const fontSize = tab?.noteFontSize ?? settings.noteFontSize;
  const lineHeight = tab?.lineHeight ?? settings.lineHeight;
  const paragraphSpacing = tab?.paragraphSpacing ?? settings.paragraphSpacing;
  const firstLineIndent = tab?.firstLineIndent ?? settings.firstLineIndent;

  // Doc mode: derive dimensions from page size + margins
  const pageSizeName = tab?.pageSize ?? settings.defaultPageSize;
  const pageDims = PAGE_SIZES[pageSizeName];
  const mTop = tab?.marginTop ?? settings.defaultMarginTop;
  const mBottom = tab?.marginBottom ?? settings.defaultMarginBottom;
  const mLeft = tab?.marginLeft ?? settings.defaultMarginLeft;
  const mRight = tab?.marginRight ?? settings.defaultMarginRight;

  // In doc mode, page width comes from paper size; in note mode, from settings
  const pageWidth = isDocMode ? inToPx(pageDims.widthIn) : (tab?.pageWidth ?? settings.pageWidth);
  const pagePaddingX = isDocMode ? inToPx(mLeft) : (tab?.pagePaddingX ?? settings.pagePaddingX);
  const pagePaddingY = isDocMode ? inToPx(mTop) : (tab?.pagePaddingY ?? settings.pagePaddingY);
  const pageHeightPx = isDocMode ? inToPx(pageDims.heightIn) : 0;

  // Content area height per page (page height minus top+bottom margins)
  const contentHeightPerPage = isDocMode ? pageHeightPx - inToPx(mTop) - inToPx(mBottom) : 0;
  // Gap between content areas across a page break: bottom margin + visual gap + top margin
  const gapHeight = inToPx(mBottom) + PAGE_GAP + inToPx(mTop);

  const marginTopPx = inToPx(mTop);
  const marginBottomPx = inToPx(mBottom);

  // Real-time collaboration state
  // ydoc is created once and reused across sessions so the TipTap Collaboration
  // extension (which takes a document reference at creation time) is stable.
  const ydocRef = useRef<import('yjs').Doc | null>(null);
  if (!ydocRef.current) {
    ydocRef.current = new Y.Doc();
  }
  const [collabRoomId, setCollabRoomId] = useState<string | null>(null);
  const [collabConnecting, setCollabConnecting] = useState(false);
  const [collabConnected, setCollabConnected] = useState(false);
  const [showCollabPanel, setShowCollabPanel] = useState(false);
  // Collab bar is hidden by default; expands when user clicks the collab button or a session is active
  const [showCollabBar, setShowCollabBar] = useState(false);
  const providerRef = useRef<import('y-websocket').WebsocketProvider | null>(null);

  const startCollaboration = useCallback(async () => {
    setCollabConnecting(true);
    const available = await isCollabServerAvailable();
    if (!available) {
      alert('Collaboration is off. It only runs when FluxSlate is started with FLUXSLATE_COLLAB=1, and then only between windows on this computer.');
      setCollabConnecting(false);
      return;
    }
    if (providerRef.current) { providerRef.current.disconnect(); providerRef.current = null; }
    const roomId = generateRoomId();
    const token = await invoke<string>("collab_token");
    const { WebsocketProvider } = await import('y-websocket');
    const provider = new WebsocketProvider(`ws://localhost:18436`, roomId, ydocRef.current!, { connect: true, params: { token } });
    provider.on('status', ({ status }: { status: string }) => {
      setCollabConnected(status === 'connected');
    });
    providerRef.current = provider;
    sharedAwarenessProxy.attach(provider.awareness);
    setCollabRoomId(roomId);
    setShowCollabPanel(true);
    setShowCollabBar(true);
    setCollabConnecting(false);
  }, []);

  const joinCollaboration = useCallback(async (roomId: string) => {
    setCollabConnecting(true);
    const available = await isCollabServerAvailable();
    if (!available) {
      alert('Collaboration is off. It only runs when FluxSlate is started with FLUXSLATE_COLLAB=1, and then only between windows on this computer.');
      setCollabConnecting(false);
      return;
    }
    if (providerRef.current) { providerRef.current.disconnect(); providerRef.current = null; }
    const token = await invoke<string>("collab_token");
    const { WebsocketProvider } = await import('y-websocket');
    const normalizedRoomId = roomId.trim();
    const provider = new WebsocketProvider(`ws://localhost:18436`, normalizedRoomId, ydocRef.current!, { connect: true, params: { token } });
    provider.on('status', ({ status }: { status: string }) => {
      setCollabConnected(status === 'connected');
    });
    providerRef.current = provider;
    sharedAwarenessProxy.attach(provider.awareness);
    setCollabRoomId(normalizedRoomId);
    setShowCollabPanel(true);
    setShowCollabBar(true);
    setCollabConnecting(false);
  }, []);

  const stopCollaboration = useCallback(() => {
    providerRef.current?.disconnect();
    providerRef.current = null;
    sharedAwarenessProxy.detach();
    setCollabRoomId(null);
    setCollabConnected(false);
    setShowCollabPanel(false);
    setShowCollabBar(false);
  }, []);

  // Clean up collab provider on unmount
  useEffect(() => {
    return () => { providerRef.current?.disconnect(); };
  }, []);

  const [numPages, setNumPages] = useState(1);
  // Fit-to-width: doc mode renders the true-size Letter sheet, then scales the
  // whole stage down (≤ 1) so the ENTIRE page + every line fits the available
  // pane width with no right-edge clipping and no horizontal scroll — like a
  // real document editor. Page geometry (size/margins/breaks) stays JS-computed
  // at 1:1; only the rendered stage is scaled. Recomputed on pane resize.
  const [docScale, setDocScale] = useState(1);
  const docScaleRef = useRef(1);
  const [slashMenu, setSlashMenu] = useState<{ open: boolean; startPos: number; query: string; position: { top: number; left: number } }>({
    open: false, startPos: 0, query: "", position: { top: 0, left: 0 },
  });
  const slashMenuRef = useRef(slashMenu);
  slashMenuRef.current = slashMenu;
  const editorRef = useRef<Editor | null>(null);
  const richEditorContainerRef = useRef<HTMLDivElement | null>(null);
  const isCorrectingRef = useRef(false);
  const contentJustChangedRef = useRef(false);
  const pageContainerRef = useRef<HTMLDivElement | null>(null);

  // Refs for page break engine (used in closures that need current values)
  const contentHeightRef = useRef(contentHeightPerPage);
  const gapHeightRef = useRef(gapHeight);
  const pageHeightPxRef = useRef(pageHeightPx);
  const marginTopPxRef = useRef(marginTopPx);
  const isDocRef = useRef(isDocMode);
  const numPagesRef = useRef(1);

  useEffect(() => {
    contentHeightRef.current = contentHeightPerPage;
    gapHeightRef.current = gapHeight;
    pageHeightPxRef.current = pageHeightPx;
    marginTopPxRef.current = marginTopPx;
    isDocRef.current = isDocMode;
  }, [contentHeightPerPage, gapHeight, pageHeightPx, marginTopPx, isDocMode]);

  const initialContent = useMemo(() => {
    if (!content) return undefined;
    // Markdown/text tabs are seeded from their native textual form so `# Welcome`
    // renders as an H1 instead of literal text. Native .fxd JSON is parsed as-is.
    if (formatRef.current === "markdown") return markdownToHtml(content);
    if (formatRef.current === "text") return textToHtml(content);
    try {
      return JSON.parse(content);
    } catch {
      // Plain text — wrap in paragraph
      return content ? richEditorJsonFallback(content) : undefined;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Track the last content we pushed INTO the store to avoid echo-back loops
  const lastSentContentRef = useRef<string>('');
  // False until the editor has committed and its post-mount effect has run. The
  // ONLY onUpdate that can fire before this flips true is TipTap normalizing the
  // initial doc DURING useEditor creation — i.e. inside React's render pass. Every
  // real edit fires from a DOM event, long after mount, so it stays synchronous.
  const editorReadyRef = useRef(false);

  // Commit a store write that originates in onUpdate. Before the editor is mounted,
  // the ONLY onUpdate is TipTap normalizing the freshly-seeded initial doc, and it
  // fires while React is still rendering RichEditor. Writing then does two bad
  // things: it mutates appStore/the workspace store (subscribed by FormatToolbar
  // and App), tripping React's "Cannot update a component while rendering a
  // different component" warning; and it races the content-sync effect, echoing a
  // stale/normalized doc back over the authoritative content the store already
  // holds. There is nothing new to persist at creation (the content came FROM the
  // store, and the post-mount effect seeds the outline), so drop that write
  // entirely. Every real, post-mount edit falls through and runs synchronously,
  // so macro recording and the API bridge still see content the instant it changes.
  const commitFromUpdate = useCallback((write: () => void) => {
    if (editorReadyRef.current) write();
  }, []);

  const onContentChange = useCallback(
    (json: string) => {
      // Echo guard is set synchronously so the content-sync effect never re-seeds
      // this same string, even if the store write itself is deferred.
      lastSentContentRef.current = json;
      commitFromUpdate(() => updateContent(tabId, json));
    },
    [tabId, updateContent, commitFromUpdate]
  );

  // Sync external content changes (e.g. openFilePath into active tab) back into
  // the TipTap editor. We guard against echo-backs from our own onContentChange.
  useEffect(() => {
    const ed = editorRef.current;
    if (!ed) return;
    // Skip if this content was just emitted by us (same format string).
    if (content === lastSentContentRef.current) return;
    if (!content) return;
    // Also skip when the editor already serializes to this exact content — this
    // is what keeps markdown/text tabs from ping-ponging: turndown(getHTML())
    // for an unchanged doc equals the incoming markdown, so no re-seed fires.
    if (content === serialize(ed)) return;
    if (formatRef.current === "markdown") {
      ed.commands.setContent(markdownToHtml(content), { emitUpdate: false });
      return;
    }
    if (formatRef.current === "text") {
      ed.commands.setContent(textToHtml(content), { emitUpdate: false });
      return;
    }
    try {
      const parsed = JSON.parse(content);
      ed.commands.setContent(parsed, { emitUpdate: false });
    } catch {
      ed.commands.setContent(richEditorJsonFallback(content), { emitUpdate: false });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content]);

  // Extracted cursor guard — bounces cursor out of margin/gap dead zones
  const runCursorGuard = useCallback((ed: Editor) => {
    const { anchor } = ed.state.selection;
    const container = pageContainerRef.current;
    if (!container) return;

    try {
      const coords = ed.view.coordsAtPos(anchor);
      const containerRect = container.getBoundingClientRect();
      // coords/containerRect are in SCALED screen space (the stage is fit-to-width
      // scaled); the page geometry below is in unscaled page px. Convert the
      // measured offset into page px, and scale target offsets back to screen px.
      const scale = docScaleRef.current || 1;
      const relY = (coords.top - containerRect.top) / scale;

      const ph = pageHeightPxRef.current;
      const mt = marginTopPxRef.current;
      const ch = contentHeightRef.current;
      const stride = ph + PAGE_GAP;

      // Check each page break dead zone (gaps between pages)
      for (let i = 0; i < numPagesRef.current - 1; i++) {
        const contentBottom = i * stride + mt + ch;
        const nextContentTop = (i + 1) * stride + mt;

        if (relY >= contentBottom && relY <= nextContentTop) {
          isCorrectingRef.current = true;
          const midpoint = (contentBottom + nextContentTop) / 2;
          const targetY = relY < midpoint
            ? contentBottom - 4
            : nextContentTop + 4;

          const targetPos = ed.view.posAtCoords({
            left: coords.left,
            top: containerRect.top + targetY * scale,
          });

          if (targetPos) {
            ed.commands.setTextSelection(targetPos.pos);
          }
          isCorrectingRef.current = false;
          return;
        }
      }

      // Check top margin of first page
      if (relY < mt) {
        isCorrectingRef.current = true;
        const targetPos = ed.view.posAtCoords({
          left: coords.left,
          top: containerRect.top + (mt + 4) * scale,
        });
        if (targetPos) ed.commands.setTextSelection(targetPos.pos);
        isCorrectingRef.current = false;
        return;
      }

      // Check bottom margin of last page
      const lastContentBottom = (numPagesRef.current - 1) * stride + mt + ch;
      if (relY >= lastContentBottom) {
        isCorrectingRef.current = true;
        const targetPos = ed.view.posAtCoords({
          left: coords.left,
          top: containerRect.top + (lastContentBottom - 4) * scale,
        });
        if (targetPos) ed.commands.setTextSelection(targetPos.pos);
        isCorrectingRef.current = false;
        return;
      }
    } catch {
      // coords not available (e.g., empty doc)
    }
  }, []);

  // CommandPalette integrations
  useEffect(() => {
    const onInsertToc = () => {
      if (editorRef.current) {
        try { (editorRef.current.commands as any).insertTableOfContents?.(); } catch {}
      }
    };
    window.addEventListener('fluxslate:insert-toc', onInsertToc);
    return () => {
      window.removeEventListener('fluxslate:insert-toc', onInsertToc);
    };
  }, []);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4, 5, 6] },
        // StarterKit v3 bundles Underline; disable it so the explicit Underline
        // below doesn't double-register (tiptap "Duplicate extension names").
        underline: false,
      }),
      Underline,
      TextStyle,
      FontFamily,
      FontSize,
      Color,
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      Highlight.configure({ multicolor: true }),
      Placeholder.configure({
        placeholder: isDocMode ? "Start writing your document..." : "Start writing your note...",
      }),
      Typography,
      PageBreakExtension,
      SectionBreakExtension,
      EquationExtension,
      ColumnsExtension,
      CalloutExtension,
      ToggleExtension,
      SmartChipExtension,
      MergeFieldExtension,
      CommentMarkExtension,
      SuggestedEditExtension,
      FootnoteExtension,
      TableOfContentsExtension,
      CitationExtension,
      BibliographyExtension,
      VideoExtension,
      AudioExtension,
      EmbedBlockExtension,
      BookmarkBlockExtension,
      FileAttachmentExtension,
      AudioRecordingExtension,
      Table.configure({ resizable: true }),
      TableRow,
      AlignedTableCell,
      AlignedTableHeader,
      RemoteAwareImage.configure({ inline: false, allowBase64: true, docKey: () => useAppStore.getState().tabs.find((current) => current.id === tabId)?.filePath ?? tabId }),
      TaskList,
      TaskItem.configure({ nested: true }),
      AutoCorrectExtension,
      // Collaboration extension — always included so the editor is stable and
      // the shared Y.Doc is ready for a WebsocketProvider when collab starts.
      // NOTE: CollaborationCursor is intentionally NOT registered here. Its
      // ProseMirror plugin dereferences a live Yjs awareness/ySyncPlugin state
      // at creation time and crashes the editor when bound to a stub provider
      // (no live document) — which is the steady state until a user starts a
      // session. Remote-cursor rendering is deferred; presence is still shown
      // via the CollabPresence list. See restore notes.
      Collaboration.configure({ document: ydocRef.current! }),
    ],
    content: initialContent,
    editable: !tab?.locked,
    onUpdate: ({ editor: ed }) => {
      contentJustChangedRef.current = true;
      onContentChange(serialize(ed));
      // Relay the heading outline so the workspace Outline panel populates for
      // rich (note/markdown) tabs — the mirror tab id === the workspace tab id.
      // Same render-phase guard as the content write: compute the outline now,
      // but defer the workspace-store write when it originates from the initial
      // (render-phase) normalization. WHAT the outline contains is unchanged.
      const outline = buildOutline(ed.state.doc);
      commitFromUpdate(() => useWorkspaceStore.getState().updateTabOutline(tabId, outline));
      // Update slash command query if menu is open
      const sm = slashMenuRef.current;
      if (sm.open) {
        const { anchor } = ed.state.selection;
        if (anchor <= sm.startPos) {
          // Cursor moved before slash — close menu
          setSlashMenu((s) => ({ ...s, open: false }));
        } else {
          // Extract text between slash and cursor (the "/" itself is at startPos)
          const query = ed.state.doc.textBetween(sm.startPos + 1, anchor, "");
          if (query.includes(" ") || query.length > 20) {
            setSlashMenu((s) => ({ ...s, open: false }));
          } else {
            setSlashMenu((s) => ({ ...s, query }));
          }
        }
      }
    },
    onSelectionUpdate: ({ editor: ed }) => {
      // Dead zone cursor guard: bounce cursor out of margin/gap areas between pages
      if (contentJustChangedRef.current) {
        contentJustChangedRef.current = false;
        // Content just changed — defer guard to run AFTER the page break plugin
        // has recalculated spacers (which happens in the same update cycle).
        // A short rAF delay ensures the layout is settled.
        requestAnimationFrame(() => {
          if (isCorrectingRef.current || !isDocRef.current || numPagesRef.current < 1) return;
          runCursorGuard(ed);
        });
        return;
      }
      if (!isDocRef.current || isCorrectingRef.current || numPagesRef.current < 1) return;
      runCursorGuard(ed);
    },
    editorProps: {
      attributes: {
        class: `rich-editor-content${isDocMode ? " rich-editor-doc-flex" : " rich-editor-note"}`,
        style: `font-family: ${fontFamily}; font-size: ${fontSize}px;`,
        spellcheck: spellCheck ? "true" : "false",
        // tiptap 3.35 gives the editor role="textbox"; axe requires it to have a name.
        "aria-label": isDocMode ? "Document text" : "Note text",
        "aria-multiline": "true",
      },
      handlePaste: (view, event) => {
        const items = event.clipboardData?.items;
        if (!items) return false;
        for (const item of Array.from(items)) {
          if (item.type.startsWith('image/')) {
            event.preventDefault();
            const file = item.getAsFile();
            if (!file) continue;
            if (isOversizedImage(file)) { window.alert("Image is too large to insert (maximum 5 MB)."); return true; }
            const reader = new FileReader();
            reader.onload = () => {
              const src = reader.result as string;
              view.dispatch(view.state.tr.replaceSelectionWith(
                view.state.schema.nodes.image.create({ src })
              ));
            };
            reader.readAsDataURL(file);
            return true;
          }
        }
        return false;
      },
      handleDrop: (view, event) => {
        const files = event.dataTransfer?.files;
        if (!files || files.length === 0) return false;
        for (const file of Array.from(files)) {
          if (file.type.startsWith('image/')) {
            if (isOversizedImage(file)) { event.preventDefault(); window.alert("Image is too large to insert (maximum 5 MB)."); return true; }
            event.preventDefault();
            const reader = new FileReader();
            reader.onload = () => {
              const src = reader.result as string;
              const pos = view.posAtCoords({ left: event.clientX, top: event.clientY });
              if (pos) {
                view.dispatch(view.state.tr.insert(pos.pos,
                  view.state.schema.nodes.image.create({ src })
                ));
              }
            };
            reader.readAsDataURL(file);
            return true;
          }
        }
        return false;
      },
      handleKeyDown: (_view, event) => {
        if (event.key === "Tab" && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault();
          const ed = editorRef.current;
          if (!ed) return true;
          if (ed.isActive("listItem")) {
            if (event.shiftKey) {
              ed.chain().focus().liftListItem("listItem").run();
            } else {
              ed.chain().focus().sinkListItem("listItem").run();
            }
          } else if (!event.shiftKey) {
            ed.chain().focus().insertContent("\t").run();
          }
          return true;
        }
        // Slash command trigger: "/" at start of empty block or after whitespace
        if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey) {
          const ed = editorRef.current;
          if (ed && !slashMenuRef.current.open) {
            const { anchor } = ed.state.selection;
            // Check if at start of block or after whitespace
            const textBefore = ed.state.doc.textBetween(Math.max(0, anchor - 1), anchor, " ");
            if (anchor <= 1 || textBefore === "" || /\s/.test(textBefore)) {
              try {
                const coords = ed.view.coordsAtPos(anchor);
                setSlashMenu({
                  open: true,
                  startPos: anchor,
                  query: "",
                  position: { top: coords.bottom + 4, left: coords.left },
                });
              } catch {
                // coords not available
              }
            }
          }
        }
        return false;
      },
    },
  });

  // Keep ref in sync so handleKeyDown closure can access editor
  useEffect(() => {
    editorRef.current = editor ?? null;
    // Expose editor instance globally for panels (SuggestingPanel etc.)
    (window as unknown as Record<string, unknown>).__fluxslateEditor = editor ?? null;
    // Seed the outline once on ready so the Outline panel reflects existing
    // headings before the first edit (BUG: outline was empty for rich tabs).
    if (editor) {
      // The editor is now committed: onUpdate can only fire from real edits after
      // this point, so subsequent store writes are safe to run synchronously.
      editorReadyRef.current = true;
      // This seed runs post-commit (useEffect), never during render, so it writes
      // synchronously.
      useWorkspaceStore.getState().updateTabOutline(tabId, buildOutline(editor.state.doc));
    }
  }, [editor, tabId]);

  // Wire up PageBreakExtension storage with current values via refs
  useEffect(() => {
    if (!editor) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const storage = (editor.storage as any).pageBreak as PageBreakStorage;
    storage.getContentHeight = () => contentHeightRef.current;
    storage.getGapHeight = () => gapHeightRef.current;
    storage.getIsDocMode = () => isDocRef.current;
    storage.getScale = () => docScaleRef.current;
    storage.onPagesChanged = (pages: number) => {
      if (pages !== numPagesRef.current) {
        numPagesRef.current = pages;
        setNumPages(pages);
      }
    };
  }, [editor]);

  // Fit-to-width: measure the doc pane and scale the sheet so the whole Letter
  // page (816px) + its text fits the available width with no clip / no h-scroll.
  // A ResizeObserver keeps it correct when the window resizes or the Contents /
  // outline panel toggles. Never upscales past 1:1 (a small page stays centered).
  useEffect(() => {
    const el = richEditorContainerRef.current;
    if (!el || !isDocMode || pageWidth <= 0) {
      docScaleRef.current = 1;
      setDocScale(1);
      return;
    }
    const recompute = () => {
      const cs = getComputedStyle(el);
      const padX =
        (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const avail = el.clientWidth - padX;
      if (avail <= 0) return;
      const next = Math.min(1, avail / pageWidth);
      const clamped = next > 0 ? next : 1;
      if (clamped !== docScaleRef.current) {
        docScaleRef.current = clamped;
        setDocScale(clamped);
      }
    };
    recompute();
    const ro = new ResizeObserver(recompute);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isDocMode, pageWidth]);

  // Render page decorations only near the viewport; recompute on scroll/resize.
  const [pageWindow, setPageWindow] = useState({ start: 0, end: 2 });
  useEffect(() => {
    const el = richEditorContainerRef.current;
    if (!el || !isDocMode) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const scale = docScaleRef.current || 1;
      const stage = pageContainerRef.current;
      const top = stage
        ? (el.getBoundingClientRect().top - stage.getBoundingClientRect().top) / scale
        : el.scrollTop / scale;
      const next = visiblePageRange(numPages, pageHeightPx, PAGE_GAP, top, el.clientHeight / scale);
      setPageWindow((p) => (p.start === next.start && p.end === next.end ? p : next));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    el.addEventListener("scroll", schedule, { passive: true });
    const ro = new ResizeObserver(schedule);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", schedule);
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [isDocMode, numPages, pageHeightPx, docScale]);

  // Sync editor base font with per-tab settings (stable after creation)
  useEffect(() => {
    if (!editor) return;
    editor.setOptions({
      editorProps: {
        attributes: {
          class: `rich-editor-content${isDocMode ? " rich-editor-doc-flex" : " rich-editor-note"}`,
          style: `font-family: ${fontFamily}; font-size: ${fontSize}px;`,
          spellcheck: spellCheck ? "true" : "false",
          "aria-label": isDocMode ? "Document text" : "Note text",
          "aria-multiline": "true",
        },
      },
    });
  }, [editor, fontFamily, fontSize, isDocMode, spellCheck]);

  // Sync document lock state: make editor read-only when tab is locked
  const isLocked = tab?.locked ?? false;
  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!isLocked);
  }, [editor, isLocked]);

  // Clean up spacer margins on unmount or mode change
  useEffect(() => {
    return () => {
      const ed = editorRef.current;
      if (ed?.view?.dom) {
        for (const child of Array.from(ed.view.dom.children) as HTMLElement[]) {
          if (child.dataset.pbMargin) {
            child.style.marginTop = "";
            delete child.dataset.pbMargin;
          }
        }
      }
    };
  }, [isDocMode]);

  // AI replace: replace current selection with AI result
  useEffect(() => {
    const handler = (e: Event) => {
      const ed = editorRef.current;
      if (!ed) return;
      const text = (e as CustomEvent).detail?.text;
      if (typeof text !== "string") return;
      const { from, to } = ed.state.selection;
      if (from === to) return;
      ed.chain().focus().deleteRange({ from, to }).insertContentAt(from, text).run();
    };
    window.addEventListener("fluxslate:ai-replace", handler);
    return () => window.removeEventListener("fluxslate:ai-replace", handler);
  }, []);

  // AI insert below: insert text after the current selection
  useEffect(() => {
    const handler = (e: Event) => {
      const ed = editorRef.current;
      if (!ed) return;
      const text = (e as CustomEvent).detail?.text;
      if (typeof text !== "string") return;
      const { to } = ed.state.selection;
      ed.chain().focus().insertContentAt(to, "\n" + text).run();
    };
    window.addEventListener("fluxslate:ai-insert-below", handler);
    return () => window.removeEventListener("fluxslate:ai-insert-below", handler);
  }, []);

  // Thesaurus replace: replace current selection with chosen word
  useEffect(() => {
    const handler = (e: Event) => {
      const ed = editorRef.current;
      if (!ed) return;
      const word = (e as CustomEvent).detail?.word as string;
      if (typeof word !== "string" || !word) return;
      const { from, to } = ed.state.selection;
      if (from === to) {
        ed.chain().focus().insertContent(word).run();
      } else {
        ed.chain().focus().deleteRange({ from, to }).insertContentAt(from, word).run();
      }
    };
    window.addEventListener("fluxslate:thesaurus-replace", handler);
    return () => window.removeEventListener("fluxslate:thesaurus-replace", handler);
  }, []);

  // Spell replace: replace text at plain-text offset with replacement
  useEffect(() => {
    const handler = (e: Event) => {
      const ed = editorRef.current;
      if (!ed) return;
      const detail = (e as CustomEvent).detail as { offset: number; length: number; replacement: string };
      if (!detail || typeof detail.offset !== "number" || typeof detail.length !== "number") return;
      const { offset, length, replacement } = detail;

      const doc = ed.state.doc;
      let acc = 0;
      let startPos: number | null = null;
      let endPos: number | null = null;
      doc.descendants((node, pos) => {
        if (!node.isText || !node.text) return;
        const text = node.text as string;
        const nodeStart = acc;
        const nodeEnd = acc + text.length;

        if (startPos === null && offset >= nodeStart && offset <= nodeEnd) {
          const within = Math.max(0, Math.min(text.length, offset - nodeStart));
          startPos = pos + within;
        }
        if (endPos === null && (offset + length) >= nodeStart && (offset + length) <= nodeEnd) {
          const withinEnd = Math.max(0, Math.min(text.length, (offset + length) - nodeStart));
          endPos = pos + withinEnd;
        }

        acc = nodeEnd;
      });

      if (startPos == null) startPos = 0;
      if (endPos == null) endPos = startPos;

      if (length === 0) {
        ed.chain().focus().insertContentAt(startPos, replacement).run();
      } else {
        ed.chain().focus().deleteRange({ from: startPos, to: endPos }).insertContentAt(startPos, replacement).run();
      }
    };
    window.addEventListener("fluxslate:spell-replace", handler);
    return () => window.removeEventListener("fluxslate:spell-replace", handler);
  }, []);

  // Scroll to comment when clicked in sidebar
  useEffect(() => {
    const handler = (e: Event) => {
      const ed = editorRef.current;
      if (!ed) return;
      const commentId = (e as CustomEvent).detail?.commentId;
      if (!commentId) return;
      // Find the comment mark in the document
      let foundPos = -1;
      ed.state.doc.descendants((node, pos) => {
        if (foundPos >= 0) return false;
        if (!node.isText) return;
        const mark = node.marks.find(
          (m) => m.type.name === "commentMark" && m.attrs.commentId === commentId
        );
        if (mark) {
          foundPos = pos;
          return false;
        }
      });
      if (foundPos >= 0) {
        ed.commands.setTextSelection(foundPos);
        ed.commands.scrollIntoView();
      }
    };
    window.addEventListener("fluxslate:scroll-to-comment", handler);
    return () => window.removeEventListener("fluxslate:scroll-to-comment", handler);
  }, []);

  // Mail merge: insert field placeholder at cursor
  useEffect(() => {
    const handler = (e: Event) => {
      const ed = editorRef.current;
      if (!ed) return;
      const text = (e as CustomEvent).detail?.text;
      if (text) {
        ed.chain().focus().insertContent(text).run();
      }
    };
    window.addEventListener("fluxslate:insert-text", handler);
    return () => window.removeEventListener("fluxslate:insert-text", handler);
  }, []);

  // Listen for comment deletion to remove marks from editor
  useEffect(() => {
    const handler = (e: Event) => {
      const ed = editorRef.current;
      if (!ed) return;
      const commentId = (e as CustomEvent).detail?.commentId;
      if (!commentId) return;
      ed.commands.unsetCommentMark(commentId);
    };
    window.addEventListener("fluxslate:remove-comment-mark", handler);
    return () => window.removeEventListener("fluxslate:remove-comment-mark", handler);
  }, []);

  // Total height of all pages + gaps
  const totalHeight = isDocMode
    ? numPages * pageHeightPx + (numPages - 1) * PAGE_GAP
    : 0;

  // SVG clip-path — physically clips content AND caret to page content areas.
  // Unlike CSS mask, clip-path clips the browser's native caret rendering.
  const clipId = `page-clip-${tabId}`;
  const clipRects = useMemo(() => {
    if (!isDocMode || numPages < 1 || contentHeightPerPage <= 0) return [];
    const stride = pageHeightPx + PAGE_GAP;
    return Array.from({ length: numPages }, (_, i) => ({
      top: i * stride + marginTopPx,
      height: contentHeightPerPage,
    }));
  }, [isDocMode, numPages, pageHeightPx, marginTopPx, contentHeightPerPage]);

  // Slash command execute: delete the "/query" text, then apply the command
  const handleSlashExecute = useCallback(() => {
    const ed = editorRef.current;
    const sm = slashMenuRef.current;
    if (ed && sm.open) {
      const { anchor } = ed.state.selection;
      // Delete from startPos (the "/") through current cursor
      ed.chain().focus().deleteRange({ from: sm.startPos, to: anchor }).run();
    }
    setSlashMenu((s) => ({ ...s, open: false }));
  }, []);

  const handleSlashClose = useCallback(() => {
    setSlashMenu((s) => ({ ...s, open: false }));
  }, []);

  const showSuggestingPanel = useAppStore((s) => s.showSuggestingPanel);
  const toggleSuggestingPanel = useAppStore((s) => s.toggleSuggestingPanel);
  const toggleSuggestingMode = useAppStore((s) => s.toggleSuggestingMode);
  const showFindReplace = useAppStore((s) => s.showFindReplace);
  const toggleFindReplace = useAppStore((s) => s.toggleFindReplace);

  // Build TrackedChange[] from editor's suggested edits for the TrackChanges panel
  const trackedChanges: TrackedChange[] = useMemo(() => {
    if (!editor || !tab?.suggestingMode) return [];
    const changes: TrackedChange[] = [];
    const seen = new Set<string>();
    editor.state.doc.descendants((node, pos) => {
      if (!node.isText) return;
      const mark = node.marks.find((m) => m.type.name === "suggestedEditMark");
      if (!mark) return;
      const editId = mark.attrs.editId as string;
      if (seen.has(editId)) return;
      seen.add(editId);
      changes.push({
        id: editId,
        type: (mark.attrs.editType as string) === "delete" ? "delete" : "insert",
        author: (mark.attrs.editAuthor as string) || "You",
        timestamp: new Date(),
        contentPreview: node.text ?? "",
        from: pos,
        to: pos + node.nodeSize,
      });
    });
    return changes;
  }, [editor, editor?.state.doc, tab?.suggestingMode]);

  const handleEditorContextMenu = useCallback(
    (e: React.MouseEvent) => {
      // Only intercept right-clicks inside the TipTap editor area
      const target = e.target as HTMLElement;
      if (!target.closest(".rich-editor-content")) return;

      e.preventDefault();

      const ed = editorRef.current;
      const hasSelection = ed ? ed.state.selection.from !== ed.state.selection.to : false;

      const items: ContextMenuItem[] = [
        {
          label: "Cut",
          action: () => {
            document.execCommand("cut");
          },
          disabled: !hasSelection,
        },
        {
          label: "Copy",
          action: () => {
            document.execCommand("copy");
          },
          disabled: !hasSelection,
        },
        {
          label: "Paste",
          action: () => {
            navigator.clipboard.readText().then((text) => {
              ed?.chain().focus().insertContent(text).run();
            });
          },
        },
        { label: "", action: () => {}, separator: true },
        {
          label: "Paste as Web Content",
          action: () => {
            pasteAsWebContent();
          },
        },
      ];

      setCtxMenu({ items, x: e.clientX, y: e.clientY });
    },
    [],
  );

  const pasteAsWebContent = useCallback(async () => {
    const ed = editorRef.current;
    if (!ed) return;

    try {
      // Try to read HTML from clipboard first
      const clipboardItems = await navigator.clipboard.read();
      let htmlContent: string | null = null;

      for (const item of clipboardItems) {
        if (item.types.includes("text/html")) {
          const blob = await item.getType("text/html");
          htmlContent = await blob.text();
          break;
        }
      }

      // Fall back to plain text wrapped in a paragraph
      if (!htmlContent) {
        const plainText = await navigator.clipboard.readText();
        if (!plainText) return;
        htmlContent = `<p>${plainText.replace(/\n\n/g, "</p><p>").replace(/\n/g, "<br>")}</p>`;
      }

      // PV1: images in pasted web content are fetched only if this document allows remote images (https only).
      const docKey = useAppStore.getState().tabs.find((current) => current.id === tabId)?.filePath ?? tabId;
      const clipped = await clipFromHtml(htmlContent, undefined, { allowRemoteImages: isRemoteAllowedFor(docKey) });
      ed.chain().focus().insertContent(clipped.content).run();
    } catch (err) {
      // Clipboard API denied or empty -- try plain text fallback
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          ed.chain().focus().insertContent(text).run();
        }
      } catch {
        // Clipboard entirely unavailable
      }
    }
  }, [tabId]);

  useImperativeHandle(ref, () => ({
    getEditor: () => editorRef.current,
    focus: () => { editorRef.current?.commands.focus(); },
    undo: () => { editorRef.current?.commands.undo(); },
    redo: () => { editorRef.current?.commands.redo(); },
    setCaret: (position: number) => {
      const ed = editorRef.current;
      if (!ed) return;
      const clamped = Math.max(0, Math.min(position, ed.state.doc.content.size));
      ed.commands.setTextSelection(clamped);
      ed.commands.focus();
    },
  }), [editor]);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <FormatToolbar editor={editor} />
      {showFindReplace && <FindReplaceBar editor={editor} onClose={toggleFindReplace} />}
      {/* Collab toggle button — always accessible even when bar is collapsed */}
      {!showCollabBar && !collabRoomId && (
        <div className="fs-collab-status justify-end">
          <button
            onClick={() => setShowCollabBar(true)}
            className="inline-flex items-center gap-1.5 text-fp-text-muted hover:text-fp-accent transition-colors"
            title="Collaborate between windows on this computer (needs FLUXSLATE_COLLAB=1)"
          >
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-fp-text-muted" aria-hidden />
            <span className="tracking-wide uppercase text-[10px]" style={{ fontFamily: "var(--font-mono)" }}>Collab</span>
            <span aria-hidden>▸</span>
          </button>
        </div>
      )}

      {/* Collaboration bar — only visible when active or explicitly opened */}
      {showCollabBar && <div className="flex items-center gap-2 px-3 py-1 bg-fp-bg-tertiary border-b border-fp-border flex-shrink-0 text-xs">
        {collabRoomId ? (
          <>
            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${collabConnected ? 'bg-green-500' : 'bg-yellow-500'}`} />
            <span className="text-fp-text-secondary">Room:</span>
            <span className="font-mono font-bold text-fp-accent tracking-widest">{collabRoomId}</span>
            <button
              onClick={() => { navigator.clipboard.writeText(collabRoomId); }}
              className="px-1.5 py-0.5 rounded text-fp-text-muted hover:text-fp-text hover:bg-fp-surface transition-colors"
              title="Copy room ID"
            >Copy</button>
            <button onClick={stopCollaboration} className="px-1.5 py-0.5 rounded text-fp-text-muted hover:text-red-400 hover:bg-fp-surface transition-colors">Stop</button>
            <div className="ml-auto">
              <CollabPresence provider={providerRef.current ?? stubProvider} localClientId={providerRef.current?.awareness?.clientID ?? null} />
            </div>
          </>
        ) : (
          <>
            <CollabStartControls
              onStart={startCollaboration}
              onJoin={joinCollaboration}
              connecting={collabConnecting}
            />
          </>
        )}
      </div>}

      {showCollabPanel && collabRoomId && (
        <div className="fixed right-4 top-24 z-[70] w-72">
          <CollaborativeEditing
            collaborators={[]}
            content=""
          />
        </div>
      )}

      <div className="flex flex-1 min-h-0">
      <div
        ref={richEditorContainerRef}
        className="flex-1 overflow-y-auto rich-editor-scroll"
        dir={tab?.textDirection === "auto" ? undefined : tab?.textDirection}
        onContextMenu={handleEditorContextMenu}
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }}
        onDrop={(e) => {
          const files = e.dataTransfer.files;
          if (!files.length || !editor) return;
          e.preventDefault();
          for (let i = 0; i < files.length; i++) {
            const file = files[i];
            if (!file.type.startsWith('image/')) continue;
            if (isOversizedImage(file)) { window.alert("Image is too large to insert (maximum 5 MB)."); continue; }
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                editor.chain().focus().setImage({ src: reader.result }).run();
              }
            };
            reader.readAsDataURL(file);
          }
        }}
      >
        {/* Note mode: a single warm paper sheet holding the meta header + writing,
            so the note reads as a leaf you write on rather than text floating on
            the dark desk. */}
        {!isDocMode && (
          <div
            className="rich-editor-paper"
            style={{
              maxWidth: pageWidth,
              margin: "0 auto",
              padding: `${Math.min(pagePaddingY, 24)}px ${pagePaddingX}px ${pagePaddingY + 48}px`,
            }}
          >
            <div className="fs-folio-marker" aria-hidden="true">FOLIO {folioLabel} · DRAFT · LOCAL</div>
            <div className="rich-editor-note-meta">
            {/* Cover image */}
            {tab?.coverImage && (
              <div
                className="relative w-full h-[180px] rounded-b-lg overflow-hidden group/cover mt-0"
                style={coverImageStyle(tab.coverImage, isRemoteAllowedFor(tab.filePath ?? tabId))}
              >
                {coverBlockedNotice(tab.coverImage, isRemoteAllowedFor(tab.filePath ?? tabId)) && <div className="absolute inset-0 flex items-center justify-center text-xs text-fp-text-muted">{coverBlockedNotice(tab.coverImage, isRemoteAllowedFor(tab.filePath ?? tabId))}</div>}
                {isRemoteSrc(tab.coverImage) && !isRemoteAllowedFor(tab.filePath ?? tabId) && <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-fp-text-muted">Cover image from {new URL(tab.coverImage).host} not loaded<button onClick={() => { allowRemoteFor(tab.filePath ?? tabId); window.dispatchEvent(new Event("fluxslate:remote-images-allowed")); }} className="px-2 py-1 rounded border border-fp-border hover:bg-fp-surface">Load remote images in this document</button></div>}
                <button
                  onClick={() => {
                    const url = prompt("Cover image URL (leave empty to remove):", tab.coverImage ?? "");
                    if (url !== null) updateDocSettings(tabId, { coverImage: url || undefined });
                  }}
                  className="absolute bottom-2 right-2 text-[10px] bg-black/50 text-white px-2 py-1 rounded opacity-0 group-hover/cover:opacity-100 transition-opacity"
                >
                  Change cover
                </button>
              </div>
            )}
            {/* Page icon + add cover/icon buttons */}
            <div className="relative flex items-end gap-2 mt-0 mb-1 group/header">
              {/* Page icon */}
              <div className="relative">
                <button
                  onClick={() => setShowIconPicker(!showIconPicker)}
                  className={`text-4xl leading-none hover:bg-fp-surface/50 rounded transition-colors p-1 ${
                    tab?.pageIcon ? "" : "opacity-0 group-hover/header:opacity-40 text-xl"
                  }`}
                  title={tab?.pageIcon ? "Change icon" : "Add icon"}
                >
                  {tab?.pageIcon || "ðŸ˜€"}
                </button>
                {showIconPicker && (
                  <PageIconPicker
                    currentIcon={tab?.pageIcon}
                    onSelect={(emoji) => {
                      updateDocSettings(tabId, { pageIcon: emoji });
                      setShowIconPicker(false);
                    }}
                    onClose={() => setShowIconPicker(false)}
                  />
                )}
              </div>
              {/* Add cover button (when no cover) */}
              {!tab?.coverImage && (
                <button
                  onClick={() => {
                    const url = prompt("Cover image URL:");
                    if (url) updateDocSettings(tabId, { coverImage: url });
                  }}
                  className="text-[10px] text-fp-text-muted hover:text-fp-text px-1.5 py-0.5 rounded hover:bg-fp-surface transition-all opacity-0 group-hover/header:opacity-100"
                >
                  Add cover
                </button>
              )}
            </div>
            {/* Document tags */}
            <div className="flex items-center gap-1 flex-wrap mt-1 mb-2 group/tags">
              {(tab?.tags ?? []).map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-fp-accent/15 text-fp-accent"
                >
                  {tag}
                  <button
                    onClick={() => updateDocSettings(tabId, { tags: (tab?.tags ?? []).filter((t) => t !== tag) })}
                    className="hover:text-red-400 transition-colors leading-none"
                  >&times;</button>
                </span>
              ))}
              {addingTag ? (
                <input
                  autoFocus
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newTag.trim()) {
                      const tags = [...(tab?.tags ?? [])];
                      if (!tags.includes(newTag.trim())) tags.push(newTag.trim());
                      updateDocSettings(tabId, { tags });
                      setNewTag("");
                      setAddingTag(false);
                    }
                    if (e.key === "Escape") { setNewTag(""); setAddingTag(false); }
                  }}
                  onBlur={() => { setNewTag(""); setAddingTag(false); }}
                  className="text-[10px] px-2 py-0.5 rounded-full bg-fp-surface border border-fp-border text-fp-text outline-none w-20"
                  placeholder="Tag name"
                />
              ) : (
                <button
                  onClick={() => setAddingTag(true)}
                  className="text-[10px] text-fp-text-muted hover:text-fp-accent px-1.5 py-0.5 rounded hover:bg-fp-surface transition-all opacity-0 group-hover/tags:opacity-100"
                >
                  + tag
                </button>
              )}
            </div>
            </div>
            <div className="fs-manuscript">
              <div className="fs-manuscript-rail" aria-hidden="true">
                <span className="fs-rail-folio">№ {folioLabel}</span>
                <span className="fs-rail-note">draft</span>
                <span className="fs-rail-note fs-rail-note--alt">↳ revise</span>
                <svg viewBox="0 0 46 90" className="fs-rail-doodle" aria-hidden="true">
                  <path d="M 8 6 Q 30 22 12 40 Q -4 58 22 74 Q 40 84 26 88" stroke="var(--fp-accent)" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeDasharray="3 4" />
                  <circle cx="26" cy="88" r="2.4" fill="var(--fp-accent-glow)" />
                </svg>
              </div>
              <div
                className="fs-manuscript-body"
                style={
                  {
                    "--doc-lh": lineHeight,
                    "--doc-ps": `${paragraphSpacing}px`,
                    "--doc-indent": `${firstLineIndent}px`,
                  } as React.CSSProperties
                }
              >
                <EditorContent editor={editor} />
              </div>
            </div>
          </div>
        )}
        {isDocMode && (
          <div
            className="fs-doc-fit"
            style={{
              position: "relative",
              width: pageWidth * docScale,
              height: totalHeight * docScale,
              margin: "24px auto",
            }}
          >
          <div
            ref={pageContainerRef}
            className="fs-doc-stage"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: pageWidth,
              minHeight: totalHeight,
              isolation: "isolate",
              transform: docScale < 1 ? `scale(${docScale})` : undefined,
              transformOrigin: "top left",
            }}
          >
            {/* SVG clip-path definition — clips content AND cursor to page content areas */}
            {clipRects.length > 0 && (
              <svg width="0" height="0" style={{ position: "absolute" }}>
                <defs>
                  <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
                    {clipRects.map((r, i) => (
                      <rect key={i} x={inToPx(mLeft)} y={r.top} width={pageWidth - inToPx(mLeft) - inToPx(mRight)} height={r.height} />
                    ))}
                  </clipPath>
                </defs>
              </svg>
            )}

            {/* Page sheet backgrounds */}
            {Array.from(
              { length: Math.max(0, Math.min(numPages - 1, pageWindow.end) - pageWindow.start + 1) },
              (_, k) => pageWindow.start + k,
            ).map((i) => (
              <div
                key={i}
                style={{
                  position: "absolute",
                  top: i * (pageHeightPx + PAGE_GAP),
                  left: 0,
                  width: "100%",
                  height: pageHeightPx,
                  background: "var(--fp-page-bg)",
                  boxShadow: "0 0 12px rgba(0,0,0,0.3)",
                  borderRadius: 2,
                  pointerEvents: "none",
                }}
              />
            ))}

            {/* First page top margin */}
            {numPages > 0 && (
              <div
                onMouseDown={(e) => e.preventDefault()}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: marginTopPx,
                  zIndex: 20,
                  background: "var(--fp-page-bg)",
                  cursor: "default",
                }}
              />
            )}

            {/* Dead zone overlays — opaque covers over margin areas between pages */}
            {Array.from({ length: numPages - 1 }, (_, i) => {
              const pageTop = i * (pageHeightPx + PAGE_GAP);
              const contentBottom = pageTop + marginTopPx + contentHeightPerPage;
              const pageBottom = pageTop + pageHeightPx;
              const nextPageTop = (i + 1) * (pageHeightPx + PAGE_GAP);
              return (
                <div key={`dz-${i}`}>
                  {/* Bottom margin of page i */}
                  <div
                    onMouseDown={(e) => e.preventDefault()}
                    style={{
                      position: "absolute",
                      top: contentBottom,
                      left: 0,
                      width: "100%",
                      height: pageBottom - contentBottom,
                      zIndex: 20,
                      background: "var(--fp-page-bg)",
                      cursor: "default",
                    }}
                  />
                  {/* Gap between pages */}
                  <div
                    onMouseDown={(e) => e.preventDefault()}
                    style={{
                      position: "absolute",
                      top: pageBottom,
                      left: 0,
                      width: "100%",
                      height: PAGE_GAP,
                      zIndex: 20,
                      background: "var(--fp-bg-secondary)",
                      cursor: "default",
                    }}
                  />
                  {/* Top margin of page i+1 */}
                  <div
                    onMouseDown={(e) => e.preventDefault()}
                    style={{
                      position: "absolute",
                      top: nextPageTop,
                      left: 0,
                      width: "100%",
                      height: marginTopPx,
                      zIndex: 20,
                      background: "var(--fp-page-bg)",
                      cursor: "default",
                    }}
                  />
                </div>
              );
            })}

            {/* Bottom margin of last page */}
            {numPages > 0 && (
              <div
                onMouseDown={(e) => e.preventDefault()}
                style={{
                  position: "absolute",
                  top: (numPages - 1) * (pageHeightPx + PAGE_GAP) + marginTopPx + contentHeightPerPage,
                  left: 0,
                  width: "100%",
                  height: marginBottomPx,
                  zIndex: 20,
                  background: "var(--fp-page-bg)",
                  cursor: "default",
                }}
              />
            )}

            {/* Headers & footers — rendered in margin areas above dead zones */}
            {Array.from({ length: numPages }, (_, i) => {
              const pageTop = i * (pageHeightPx + PAGE_GAP);
              const headerText = tab?.headerText;
              const footerText = tab?.footerText;
              const headerAlign = tab?.headerAlign ?? "center";
              const footerAlign = tab?.footerAlign ?? "center";
              const hfStyle: React.CSSProperties = {
                position: "absolute",
                left: inToPx(mLeft),
                right: inToPx(mRight),
                zIndex: 25,
                fontSize: 10,
                color: "var(--fp-text-muted, #999)",
                fontFamily: fontFamily,
                pointerEvents: "none",
                userSelect: "none",
                lineHeight: 1.2,
              };
              const renderText = (text: string) =>
                text.replace(/\{page\}/g, String(i + 1)).replace(/\{pages\}/g, String(numPages));
              return (
                <div key={`hf-${i}`}>
                  {headerText && (
                    <div
                      style={{
                        ...hfStyle,
                        top: pageTop + marginTopPx * 0.3,
                        textAlign: headerAlign,
                      }}
                    >
                      {renderText(headerText)}
                    </div>
                  )}
                  {footerText && (
                    <div
                      style={{
                        ...hfStyle,
                        top: pageTop + marginTopPx + contentHeightPerPage + marginBottomPx * 0.2,
                        textAlign: footerAlign,
                      }}
                    >
                      {renderText(footerText)}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Content layer — clip-path enforces hard margins (clips text + caret) */}
            <div
              style={{
                position: "relative",
                zIndex: 1,
                paddingTop: marginTopPx,
                paddingBottom: marginBottomPx,
                paddingLeft: inToPx(mLeft),
                paddingRight: inToPx(mRight),
                minHeight: totalHeight,
                boxSizing: "border-box",
                clipPath: clipRects.length > 0 ? `url(#${clipId})` : undefined,
                WebkitClipPath: clipRects.length > 0 ? `url(#${clipId})` : undefined,
                overflow: "hidden",
              }}
            >
              <div
                style={
                  {
                    "--doc-lh": lineHeight,
                    "--doc-ps": `${paragraphSpacing}px`,
                    "--doc-indent": `${firstLineIndent}px`,
                    minHeight: contentHeightPerPage,
                  } as React.CSSProperties
                }
              >
                <EditorContent editor={editor} />
              </div>
            </div>
          </div>
          </div>
        )}
      </div>
      {/* Wiki link hover preview — listens to [data-wiki-link] decorations */}
      <WikiLinkPreview
        containerRef={richEditorContainerRef}
        resolveTitle={(title) => {
          const allTabs = useAppStore.getState().tabs;
          const found = allTabs.find(
            (t) => t.title.toLowerCase() === title.toLowerCase()
          );
          return found ? found.content : null;
        }}
      />

      {showSuggestingPanel && (
        <SuggestingPanel editor={editor} onClose={toggleSuggestingPanel} />
      )}
      {tab?.suggestingMode && (
        <TrackChanges
          changes={trackedChanges}
          isTracking={!!tab.suggestingMode}
          onToggleTracking={() => toggleSuggestingMode(tabId)}
          onAccept={(id) => editor?.chain().focus().acceptSuggestedEdit(id).run()}
          onReject={(id) => editor?.chain().focus().rejectSuggestedEdit(id).run()}
          onAcceptAll={() => {
            for (const c of [...trackedChanges].reverse()) {
              editor?.chain().focus().acceptSuggestedEdit(c.id).run();
            }
          }}
          onRejectAll={() => {
            for (const c of [...trackedChanges].reverse()) {
              editor?.chain().focus().rejectSuggestedEdit(c.id).run();
            }
          }}
        />
      )}
      </div>
      {slashMenu.open && editor && (
        <SlashCommandMenu
          editor={editor}
          query={slashMenu.query}
          position={slashMenu.position}
          onClose={handleSlashClose}
          onExecute={handleSlashExecute}
        />
      )}
      {ctxMenu && createPortal(
        <ContextMenu
          items={ctxMenu.items}
          x={ctxMenu.x}
          y={ctxMenu.y}
          onClose={() => setCtxMenu(null)}
        />,
        document.body,
      )}
    </div>
  );
});
