import { useEffect, useMemo, useRef, useState } from "react";
import { useAppStore } from "../store/appStore";
import { useVersionStore } from "../store/versionStore";
import { useDatabaseStore } from "../store/databaseStore";
import { useWorkspaceStore, type WorkspaceTab } from "../store/workspaceSlice";
import {
  ENCODING_LABELS,
  ENCODING_OPTIONS,
  LINE_ENDING_OPTIONS,
  type LineEnding,
  type TextEncoding,
} from "../lib/encoding";
import { analyzeReadingLevel } from "../lib/readingLevel";
import { countWords } from "../lib/wordCount";
import { isAnyFluxDocumentPath } from "../lib/fileTypes";
import { WritingGoal } from "./WritingGoal";
import type { Language } from "../types";

const LANG_LABELS: Record<Language, string> = {
  plaintext: "Plain Text",
  html: "HTML",
  css: "CSS",
  javascript: "JavaScript",
  typescript: "TypeScript",
  json: "JSON",
  markdown: "Markdown",
  latex: "LaTeX",
  python: "Python",
  xml: "XML",
  sql: "SQL",
  yaml: "YAML",
  cpp: "C/C++",
  java: "Java",
  rust: "Rust",
  go: "Go",
  php: "PHP",
  csharp: "C#",
  kotlin: "Kotlin",
  swift: "Swift",
  bash: "Bash",
  dockerfile: "Dockerfile",
  lua: "Lua",
  groovy: "Groovy",
  fluxslate: "FluxSlate Doc",
};

function stripHtml(html: string): string {
  let previous: string;
  let text = html;
  do {
    previous = text;
    text = text.replace(/<[^>]*>/g, "");
  } while (text !== previous);
  return text.replace(/&nbsp;/g, " ");
}

interface StatusDropdownOption {
  value: string;
  label: string;
}

/**
 * Small status-bar dropdown. Reuses the frozen header overflow-menu visuals
 * (editor-menu/editor-menu-item) flipped upward, and mirrors its a11y pattern:
 * real focusable buttons, aria-haspopup/aria-expanded on the trigger,
 * outside-click + Escape dismissal, focus into the menu on open.
 */
function StatusDropdown({
  ariaLabel,
  label,
  options,
  current,
  onSelect,
}: {
  ariaLabel: string;
  label: string;
  options: StatusDropdownOption[];
  current: string;
  onSelect: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLButtonElement>("button:not([disabled])")?.focus();
  }, [open]);

  return (
    <div className="relative" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="true"
        aria-expanded={open}
        title={ariaLabel}
        className="hover:text-fp-accent transition-colors"
        onClick={() => setOpen((value) => !value)}
      >
        {label}
      </button>
      {open ? (
        <div className="editor-menu" ref={menuRef} style={{ top: "auto", bottom: "calc(100% + 8px)" }}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              className="editor-menu-item"
              aria-current={option.value === current || undefined}
              onClick={() => {
                onSelect(option.value);
                setOpen(false);
                triggerRef.current?.focus();
              }}
            >
              <span>{option.label}</span>
              {option.value === current ? (
                <span aria-hidden className="editor-menu-kbd">✓</span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Encoding + line-ending indicators for a workspace tab, with convert menus. */
function EncodingSegments({ tab }: { tab: WorkspaceTab }) {
  const setTabEncoding = useWorkspaceStore((s) => s.setTabEncoding);
  const convertTabLineEnding = useWorkspaceStore((s) => s.convertTabLineEnding);
  return (
    <>
      <StatusDropdown
        ariaLabel={`Line endings: ${tab.lineEnding} (click to convert)`}
        label={tab.lineEnding}
        options={LINE_ENDING_OPTIONS.map((eol) => ({ value: eol, label: `Convert to ${eol}` }))}
        current={tab.lineEnding}
        onSelect={(value) => convertTabLineEnding(tab.id, value as LineEnding)}
      />
      <StatusDropdown
        ariaLabel={`Encoding: ${ENCODING_LABELS[tab.encoding]} (applies on save)`}
        label={ENCODING_LABELS[tab.encoding]}
        options={ENCODING_OPTIONS.map((encoding) => ({ value: encoding, label: ENCODING_LABELS[encoding] }))}
        current={tab.encoding}
        onSelect={(value) => setTabEncoding(tab.id, value as TextEncoding)}
      />
    </>
  );
}

function getTextFromContent(content: string, language: Language): string {
  if (language !== "fluxslate") return content;
  if (!content) return "";
  try {
    const json = JSON.parse(content);
    // Walk TipTap JSON to extract text
    const extract = (node: { text?: string; content?: unknown[] }): string => {
      if (node.text) return node.text;
      if (node.content) return node.content.map((c) => extract(c as { text?: string; content?: unknown[] })).join(" ");
      return "";
    };
    return extract(json);
  } catch {
    return stripHtml(content);
  }
}

/** Read-only label for a tab's language (legacy stored tabs may carry any value). */
export function languageLabel(tab: { language: string }): string {
  return (LANG_LABELS as Record<string, string>)[tab.language] ?? String(tab.language);
}

export function StatusBar() {
  const { tabs, activeTabId, closedTabs, spellCheck, toggleSpellCheck } = useAppStore();
  const tab = tabs.find((t) => t.id === activeTabId);
  const databases = useDatabaseStore(s => s.databases);
  const versionCount = useVersionStore(s => activeTabId ? (s.snapshots[activeTabId]?.length ?? 0) : 0);

  const isDatabase = !!tab && tab.docMode === "database" && !!tab.databaseId;
  const isWiki = tab?.docMode === "wiki";

  // The disk-backed workspace tab (source of truth for encoding/line endings).
  // Rich tabs keep an appStore mirror with the same id; code tabs have none.
  const wsTab = useWorkspaceStore((s) => s.tabs.find((t) => t.id === s.activeTabId) ?? null);

  // The writing-goal counter derives from the disk-backed workspace tab, so the
  // SAME word count works for rich (TipTap/markdown) and code (plain-text) tabs.
  // Only a real FluxSlate rich doc (.fxd/.fpd) stores TipTap JSON; a plain .json
  // file opened as a code/text tab must be counted raw, not walked as a document.
  const wsWordCount = wsTab ? countWords(wsTab.content, isAnyFluxDocumentPath(wsTab.path)) : 0;

  const plainText = !tab || isDatabase || isWiki ? "" : getTextFromContent(tab.content, tab.language);
  const wordCount = plainText.trim() ? plainText.trim().split(/\s+/).length : 0;
  // Hooks must run before any early return (rules of hooks).
  const reading = useMemo(() => wordCount >= 30 ? analyzeReadingLevel(plainText) : null, [plainText, wordCount]);

  if (!tab) {
    // Code tabs have no appStore mirror, so the rich bar below cannot render.
    // Show the same frozen bar with just the workspace facts: dirty state,
    // encoding, and line endings.
    if (!wsTab) return null;
    return (
      <div className="flex items-center justify-between px-3 py-1 bg-fp-bg-secondary border-t border-fp-border text-[11px] text-fp-text-muted select-none">
        <div className="flex items-center gap-4">
          <span className={wsTab.dirty ? "text-fp-accent" : ""}>
            {wsTab.dirty ? "Modified" : "Saved"}
          </span>
          <span>{wsWordCount} words</span>
          <WritingGoal path={wsTab.path} wordCount={wsWordCount} />
        </div>
        <div className="flex items-center gap-4">
          <EncodingSegments tab={wsTab} />
          <span className="max-w-[300px] truncate" title={wsTab.path}>
            {wsTab.path}
          </span>
        </div>
      </div>
    );
  }

  const db = isDatabase ? databases.find(d => d.id === tab.databaseId) : null;

  const charCount = plainText.length;
  const isUnsaved = !isDatabase && !isWiki && tab.content !== tab.savedContent;
  const isRichNote = tab.language === "fluxslate" && !isDatabase && !isWiki;

  return (
    <div className="flex items-center justify-between px-3 py-1 bg-fp-bg-secondary border-t border-fp-border text-[11px] text-fp-text-muted select-none">
      <div className="flex items-center gap-4">
        {isDatabase ? (
          <>
            <span>{db ? db.rows.length : 0} rows</span>
            <span>{db ? db.columns.length : 0} columns</span>
          </>
        ) : isWiki ? (
          <span className="text-fp-text-muted">Wiki Mode</span>
        ) : (
          <>
            <span className={isUnsaved ? "text-fp-accent" : ""}>
              {isUnsaved ? "Modified" : "Saved"}
            </span>

            {!isRichNote && (
              <span>
                Ln {tab.cursorLine}, Col {tab.cursorCol}
              </span>
            )}

            <span>{wordCount} words</span>
            <span>{charCount} chars</span>
            {reading && (
              <span title={`Flesch-Kincaid: ${reading.fleschKincaid} | Fog: ${reading.gunningFog} | Ease: ${reading.fleschEase}`}>
                {reading.level} · {reading.readingTime} min read
              </span>
            )}
            {!isDatabase && !isWiki && wsTab ? (
              <WritingGoal path={wsTab.path} wordCount={wsWordCount} />
            ) : null}
            {versionCount > 0 && (
              <span title={`${versionCount} version snapshot${versionCount > 1 ? "s" : ""}`} className="opacity-60">
                {versionCount} ver
              </span>
            )}
          </>
        )}

        {closedTabs.length > 0 && (
          <span className="text-fp-text-muted opacity-60">
            {closedTabs.length} cached
          </span>
        )}
      </div>

      <div className="flex items-center gap-4">
        {wsTab && !isDatabase && !isWiki ? <EncodingSegments tab={wsTab} /> : null}

        <button
          onClick={toggleSpellCheck}
          title={spellCheck ? "Spell check: ON (click to toggle)" : "Spell check: OFF (click to toggle)"}
          className={`hover:text-fp-accent transition-colors ${spellCheck ? "text-fp-accent-hover" : ""}`}
        >
          {spellCheck ? "ABC\u2713" : "ABC"}
        </button>

        {tab.filePath && (
          <span className="max-w-[300px] truncate" title={tab.filePath}>
            {tab.filePath}
          </span>
        )}

        {isDatabase ? (
          <span className="text-[11px] text-fp-text-muted">
            Database
          </span>
        ) : isWiki ? (
          <span className="text-[11px] text-fp-text-muted">
            Wiki / Knowledge Base
          </span>
        ) : isRichNote ? (
          <span className="text-[11px] text-fp-text-muted">
            {tab.docMode === "doc" ? "FluxSlate Doc" : "FluxSlate Note"}
          </span>
        ) : (
          <span className="text-[11px] text-fp-text-muted">
            {languageLabel(tab)}
          </span>
        )}
      </div>
    </div>
  );
}
