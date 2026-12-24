import {
  EditorContent,
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type Editor as TiptapEditor,
  useEditor,
} from "@tiptap/react";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import StarterKit from "@tiptap/starter-kit";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import Document from "@tiptap/extension-document";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { marked } from "marked";
import { common, createLowlight } from "lowlight";
import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { WorkspaceOutlineItem, WorkspaceTab } from "../store/workspaceSlice";
import { FindReplaceBar } from "./FindReplaceBar";
// highlight.js theme: lowlight emits `.hljs`/token spans as ProseMirror decorations
// (it does NOT replace the contentEditable innerHTML the way Prism.highlightElement did,
// which is what was silently dropping typed characters in code tabs).
import "highlight.js/styles/tomorrow-night-bright.css";

// One shared lowlight registry with the common language grammars. `common` already
// covers js/ts/css/html(xml)/json/python/rust/go/sql/yaml/bash/markdown etc.
const lowlight = createLowlight(common);

export interface WorkspaceEditorHandle {
  getEditor: () => TiptapEditor | null;
  focus: () => void;
  undo: () => void;
  redo: () => void;
  setCaret: (position: number) => void;
}

interface EditorProps {
  tab: WorkspaceTab;
  active: boolean;
  showFindReplace: boolean;
  onContentChange: (tabId: string, content: string) => void;
  onOutlineChange: (tabId: string, outline: WorkspaceOutlineItem[]) => void;
  onCaretChange: (tabId: string, position: number) => void;
  onCloseFindReplace: () => void;
}

const turndown = new TurndownService({
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
  emDelimiter: "_",
  headingStyle: "atx",
});
turndown.use(gfm);

const CODE_LANGUAGES = [
  "plaintext",
  "markdown",
  "html",
  "css",
  "javascript",
  "typescript",
  "json",
  "python",
  "rust",
  "go",
  "sql",
  "yaml",
  "bash",
] as const;

type CodeLanguage = (typeof CODE_LANGUAGES)[number];

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

const normalizePrismLanguage = (language: string | null | undefined): string => {
  const value = (language || "plaintext").toLowerCase();
  if (value === "ts") return "typescript";
  if (value === "js") return "javascript";
  if (value === "yml") return "yaml";
  if (value === "shell" || value === "sh") return "bash";
  return CODE_LANGUAGES.includes(value as CodeLanguage) ? value : "plaintext";
};

const detectLanguageFromPath = (path: string): CodeLanguage => {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  switch (ext) {
    case "md":
    case "markdown":
      return "markdown";
    case "html":
    case "htm":
      return "html";
    case "css":
      return "css";
    case "js":
    case "jsx":
      return "javascript";
    case "ts":
    case "tsx":
      return "typescript";
    case "json":
      return "json";
    case "py":
      return "python";
    case "rs":
      return "rust";
    case "go":
      return "go";
    case "sql":
      return "sql";
    case "yaml":
    case "yml":
      return "yaml";
    case "sh":
    case "bash":
    case "ps1":
      return "bash";
    default:
      return "plaintext";
  }
};

const detectLanguageFromSnippet = (code: string, path: string): CodeLanguage => {
  const sample = code.slice(0, 2000);
  if (/<[A-Za-z][\s\S]*?>/.test(sample)) return "html";
  if (/^\s*\{[\s\S]*\}\s*$/.test(sample)) return "json";
  if (/^\s*(import|export)\s/m.test(sample) || /\bconst\b|\blet\b|\bfunction\b/.test(sample)) {
    return path.endsWith(".ts") || path.endsWith(".tsx") ? "typescript" : "javascript";
  }
  if (/\bdef\b|\bimport\b|\bprint\(/.test(sample) && /:\s*$|^\s*#/.test(sample)) return "python";
  if (/\bfn\b|\blet mut\b|\bimpl\b/.test(sample)) return "rust";
  if (/\bpackage main\b|\bfunc\b/.test(sample)) return "go";
  if (/^\s*SELECT\b|^\s*WITH\b/im.test(sample)) return "sql";
  if (/^\s*[A-Za-z0-9_-]+:\s/m.test(sample)) return "yaml";
  return detectLanguageFromPath(path);
};

const buildEditorHtml = async (tab: WorkspaceTab): Promise<string> => {
  if (tab.kind === "code") {
    const language = detectLanguageFromSnippet(tab.content, tab.path);
    return `<pre><code class="language-${language}">${escapeHtml(tab.content)}</code></pre>`;
  }

  if (tab.kind === "text") {
    return tab.content
      .split(/\n{2,}/)
      .map((block) => `<p>${escapeHtml(block).replaceAll("\n", "<br />")}</p>`)
      .join("");
  }

  const rendered = await marked.parse(tab.content, {
    async: false,
    breaks: true,
    gfm: true,
  });
  return rendered;
};

const serializeRichContent = (editor: TiptapEditor, tab: WorkspaceTab): string => {
  if (tab.kind === "code") {
    // Join every top-level block's text. Reading only firstChild dropped content typed
    // outside the initial (possibly empty) code block — silent data loss on save.
    const parts: string[] = [];
    editor.state.doc.forEach((node) => parts.push(node.textContent));
    return parts.join("\n").replace(/^\n+/, "");
  }

  if (tab.kind === "text") {
    return editor.getText({ blockSeparator: "\n\n" });
  }

  return turndown.turndown(editor.getHTML()).trimEnd();
};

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

// Whole-file code tabs must be exactly one code block — restricting the document
// schema to `codeBlock` makes it structurally impossible for the caret to escape
// into sibling paragraphs (the keymap exit options alone did not prevent it).
const CodeDocument = Document.extend({ content: "codeBlock" });

// CodeBlockLowlight highlights via ProseMirror decorations layered over the live
// contentEditable text — it never rewrites the node's innerHTML, so typed characters
// stay real ProseMirror text and keep flowing through onUpdate -> serializeRichContent.
// We keep the original custom node view (the language <select> toolbar) by overriding
// addNodeView on top of CodeBlockLowlight.
const HighlightedCodeBlock = CodeBlockLowlight.extend({
  addNodeView() {
    return ReactNodeViewRenderer(({ node, updateAttributes }) => {
      const language = normalizePrismLanguage(node.attrs.language);
      return (
        <NodeViewWrapper className="workspace-code-block group">
          <div className="workspace-code-toolbar">
            <select
              aria-label="Code language"
              className="workspace-code-select"
              value={language}
              onChange={(event) => updateAttributes({ language: event.target.value })}
            >
              {CODE_LANGUAGES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          <pre className={`language-${language}`}>
            <code className={`language-${language}`}>
              <NodeViewContent />
            </code>
          </pre>
        </NodeViewWrapper>
      );
    });
  },
});

export const Editor = forwardRef<WorkspaceEditorHandle, EditorProps>(function Editor(
  { active, onCaretChange, onCloseFindReplace, onContentChange, onOutlineChange, showFindReplace, tab },
  ref,
) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const initialContentRef = useRef<string | null>(null);
  // Latest persisted caret, read without making the focus effect depend on it.
  // Depending on tab.caretPosition created a feedback loop: onSelectionUpdate writes
  // caretPosition -> the focus effect re-ran focus() -> changed the selection -> repeat.
  const caretPositionRef = useRef(tab.caretPosition);
  caretPositionRef.current = tab.caretPosition;

  const initialCodeLanguage = useMemo(() => detectLanguageFromPath(tab.path), [tab.path]);

  const editor = useEditor(
    {
      immediatelyRender: false,
      shouldRerenderOnTransaction: false,
      extensions: [
        StarterKit.configure({
          codeBlock: false,
          // StarterKit v3 bundles Link + Underline; disable them here so the
          // explicitly-configured Underline/Link below don't double-register
          // (tiptap "Duplicate extension names" warning).
          link: false,
          underline: false,
          // For code tabs, swap StarterKit's permissive Document for one whose
          // schema only allows a single codeBlock (CodeDocument below).
          ...(tab.kind === "code" ? { document: false } : {}),
        }),
        ...(tab.kind === "code" ? [CodeDocument] : []),
        HighlightedCodeBlock.configure({
          lowlight,
          defaultLanguage: "plaintext",
          // For whole-file code tabs the document is a single code block, so the
          // caret must never escape it into sibling paragraphs (typing Enter / arrow
          // at the end was creating plain-text paragraphs outside the block). Inside
          // notes (kind !== "code") the default exit behavior is kept so a code block
          // embedded in prose can still be left.
          exitOnTripleEnter: tab.kind !== "code",
          exitOnArrowDown: tab.kind !== "code",
          HTMLAttributes: {
            class: "workspace-code-node",
          },
        }),
        Underline,
        Link.configure({
          autolink: true,
          openOnClick: false,
        }),
        Placeholder.configure({
          placeholder:
            tab.kind === "code" ? "Code lives here." : "Start writing. Markdown, notes, and document structure all stay local.",
        }),
      ],
      content:
        tab.kind === "code"
          ? {
              type: "doc",
              content: [
                {
                  type: "codeBlock",
                  attrs: { language: initialCodeLanguage },
                  content: tab.content ? [{ type: "text", text: tab.content }] : [],
                },
              ],
            }
          : "<p></p>",
      editorProps: {
        attributes: {
          class: "workspace-editor ProseMirror",
          spellcheck: tab.kind === "code" ? "false" : "true",
          // tiptap 3.35 gives the editor role="textbox"; axe requires it to have a name.
          "aria-label": tab.kind === "code" ? `Code: ${tab.name ?? "file"}` : "Document text",
          "aria-multiline": "true",
        },
      },
      onCreate: ({ editor: instance }) => {
        buildEditorHtml(tab).then((content) => {
          initialContentRef.current = content;
          if (tab.kind !== "code") {
            instance.commands.setContent(content, { emitUpdate: false });
          }
          onOutlineChange(tab.id, buildOutline(instance.state.doc));
          if (tab.caretPosition > 0) {
            requestAnimationFrame(() => {
              const position = Math.min(tab.caretPosition, instance.state.doc.content.size);
              instance.commands.setTextSelection(position);
            });
          }
        });
      },
      onSelectionUpdate: ({ editor: instance }) => {
        if (!activeRef.current) return;
        onCaretChange(tab.id, instance.state.selection.anchor);
      },
      onUpdate: ({ editor: instance }) => {
        const content = serializeRichContent(instance, tab);
        onContentChange(tab.id, content);
        onOutlineChange(tab.id, buildOutline(instance.state.doc));

        if (tab.kind === "code") {
          const codeNode = instance.state.doc.firstChild;
          const nextLanguage = detectLanguageFromSnippet(codeNode?.textContent ?? "", tab.path);
          if (codeNode?.attrs.language !== nextLanguage) {
            instance.commands.updateAttributes("codeBlock", { language: nextLanguage });
          }
        }
      },
    },
    [tab.id],
  );

  useEffect(() => {
    if (!editor || tab.kind === "code") return;
    if (initialContentRef.current === null) return;
    const current = serializeRichContent(editor, tab);
    if (current === tab.content) return;

    buildEditorHtml(tab).then((content) => {
      initialContentRef.current = content;
      editor.commands.setContent(content, { emitUpdate: false });
      const caret = caretPositionRef.current;
      if (caret > 0) {
        const position = Math.min(caret, editor.state.doc.content.size);
        editor.commands.setTextSelection(position);
      }
    });
    // Depend on tab.content/id/kind/path (NOT the whole tab, and NOT caretPosition): caret-only
    // updates must not re-run this effect. Re-running on every caret change caused setContent ->
    // selection reset -> onSelectionUpdate -> caret change -> re-run -> setContent ... an infinite
    // loop, because the lossy markdown round-trip keeps `current !== tab.content` permanently true.
  }, [editor, tab.content, tab.id, tab.kind, tab.path]);

  useEffect(() => {
    if (!editor || !active) return;
    requestAnimationFrame(() => {
      const position = Math.min(caretPositionRef.current, editor.state.doc.content.size);
      editor.commands.focus(position);
    });
  }, [active, editor]);

  useImperativeHandle(
    ref,
    () => ({
      getEditor: () => editor,
      focus: () => editor?.commands.focus(),
      undo: () => editor?.commands.undo(),
      redo: () => editor?.commands.redo(),
      setCaret: (position: number) => {
        if (!editor) return;
        const target = Math.min(position, editor.state.doc.content.size);
        editor.commands.setTextSelection(target);
      },
    }),
    [editor],
  );

  return (
    <div className={`flex h-full min-h-0 flex-col ${active ? "flex" : "hidden"}`}>
      {showFindReplace && active ? <FindReplaceBar editor={editor} onClose={onCloseFindReplace} /> : null}
      <div ref={hostRef} className="flex-1 overflow-auto bg-white px-10 py-8">
        <div className="mx-auto max-w-4xl">
          <div className="mb-5 flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <div className="text-xs uppercase tracking-[0.28em] text-slate-600">{tab.kind}</div>
              <div className="text-lg font-semibold text-slate-900">{tab.name}</div>
            </div>
            <div className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-500">
              {tab.dirty ? "Unsaved changes" : "Saved locally"}
            </div>
          </div>
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
});
