import { useState, useRef, useEffect, useCallback } from "react";
import type { Editor } from "@tiptap/react";
import { useAppStore } from "../store/appStore";
import { NOTE_FONT_FAMILIES, NOTE_FONT_SIZES } from "../types";
import { PageSetup } from "./PageSetup";
import { SmartChipPopup } from "./SmartChipPopup";
import BibliographyDialog from "./BibliographyDialog";
import { generateToc } from "../lib/TocGenerator";
import { createVoiceTypingSession, getVoiceConsent, setVoiceConsent, VOICE_NOTICE, isVoiceTypingSupported } from "../lib/voiceTyping";
import type { VoiceTypingStatus } from "../lib/voiceTyping";


interface FormatToolbarProps {
  editor: Editor | null;
}

const TEXT_COLOR_PRESETS = [
  "#000000", "#374151", "#dc2626", "#ea580c",
  "#eab308", "#16a34a", "#2563eb", "#9333ea",
];

const HIGHLIGHT_PRESETS = [
  "#fef08a", "#bbf7d0", "#bfdbfe", "#fecaca",
  "#fed7aa", "#e9d5ff", "#d1d5db", "transparent",
];

interface ColorPickerPopupProps {
  value: string;
  onChange: (color: string) => void;
  onReset?: () => void;
  presets: string[];
  onClose: () => void;
}

function ColorPickerPopup({ value, onChange, onReset, presets, onClose }: ColorPickerPopupProps) {
  const [hex, setHex] = useState(value.startsWith("#") ? value : "#000000");
  const popupRef = useRef<HTMLDivElement>(null);
  const nativeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", handle);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handle);
      document.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  const applyHex = () => {
    if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
      onChange(hex);
    }
  };

  return (
    <div
      ref={popupRef}
      className="absolute top-full left-0 mt-1 bg-fp-surface border border-fp-border rounded-lg shadow-xl p-3 z-50"
      style={{ minWidth: 220 }}
    >
      {/* Preset swatches — 2 rows of 4 */}
      <div className="grid grid-cols-4 gap-2 mb-3">
        {presets.map((c) => (
          <button
            key={c}
            onClick={() => { onChange(c); setHex(c.startsWith("#") ? c : "#000000"); }}
            className="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 flex items-center justify-center"
            style={{
              backgroundColor: c === "transparent" ? undefined : c,
              borderColor: c === value ? "var(--fp-accent)" : "var(--fp-border)",
            }}
            title={c === "transparent" ? "None" : c}
          >
            {c === "transparent" && (
              <svg width="14" height="14" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-fp-text-muted">
                <path d="M2 14L14 2" />
              </svg>
            )}
          </button>
        ))}
      </div>

      {/* Hex input */}
      <div className="flex items-center gap-1.5 mb-2">
        <span className="text-[11px] text-fp-text-muted">#</span>
        <input
          type="text"
          value={hex.replace("#", "")}
          onChange={(e) => {
            const v = e.target.value.replace(/[^0-9a-fA-F]/g, "").slice(0, 6);
            setHex("#" + v);
          }}
          onKeyDown={(e) => { if (e.key === "Enter") applyHex(); }}
          onBlur={applyHex}
          className="flex-1 bg-fp-bg border border-fp-border rounded px-2 py-1 text-xs text-fp-text font-mono focus:outline-none focus:ring-1 focus:ring-fp-accent"
          placeholder="000000"
        />
        <button
          onClick={() => nativeRef.current?.click()}
          className="w-7 h-7 rounded border border-fp-border overflow-hidden cursor-pointer flex-shrink-0"
          title="Custom color..."
        >
          <div className="w-full h-full" style={{
            background: "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)",
          }} />
        </button>
        <input
          ref={nativeRef}
          type="color"
          value={hex}
          onChange={(e) => { onChange(e.target.value); setHex(e.target.value); }}
          className="sr-only"
        />
      </div>

      {/* Reset button */}
      {onReset && (
        <button
          onClick={() => { onReset(); onClose(); }}
          className="text-[11px] text-fp-text-muted hover:text-fp-accent transition-colors"
        >
          Reset to default
        </button>
      )}
    </div>
  );
}

export function FormatToolbar({ editor }: FormatToolbarProps) {
  const { settings, tabs, activeTabId, toggleSuggestingMode, showSuggestingPanel, toggleSuggestingPanel } = useAppStore();
  useEffect(() => {
    const open = () => setShowBibliography(true);
    window.addEventListener('fluxslate:open-bibliography', open);
    return () => window.removeEventListener('fluxslate:open-bibliography', open);
  }, []);
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const tabFontFamily = activeTab?.noteFontFamily ?? settings.noteFontFamily;
  const tabFontSize = activeTab?.noteFontSize ?? settings.noteFontSize;
  const [showPageSetup, setShowPageSetup] = useState(false);
  const [showTextColor, setShowTextColor] = useState(false);
  const [showHighlightColor, setShowHighlightColor] = useState(false);
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);
  const [showTableMenu, setShowTableMenu] = useState(false);
  const [showBibliography, setShowBibliography] = useState(false);
  const [showStyleMenu, setShowStyleMenu] = useState(false);
  const pageSetupBtnRef = useRef<HTMLButtonElement>(null);
  const columnsRef = useRef<HTMLDivElement>(null);
  const tableMenuRef = useRef<HTMLDivElement>(null);
  const styleMenuRef = useRef<HTMLDivElement>(null);

  // Voice typing state
  const [voiceStatus, setVoiceStatus] = useState<VoiceTypingStatus>('idle');
  const voiceSessionRef = useRef<ReturnType<typeof createVoiceTypingSession> | null>(null);
  const voiceSupported = isVoiceTypingSupported();

  const toggleVoiceTyping = useCallback(() => {
    const consent = getVoiceConsent();
    if (consent === 'declined') {
      window.alert('Voice typing is off because it sends audio to an online service. You can turn it on in About FluxSlate.');
      return;
    }
    if (consent === 'unset') {
      const accepted = window.confirm(VOICE_NOTICE);
      setVoiceConsent(accepted ? 'accepted' : 'declined');
      if (!accepted) return;
    }
    if (voiceStatus === 'listening') {
      voiceSessionRef.current?.stop();
      voiceSessionRef.current = null;
      setVoiceStatus('idle');
      return;
    }
    if (!editor) return;
    const session = createVoiceTypingSession({}, {
      onResult: ({ text, isFinal }) => {
        if (isFinal) {
          editor.chain().focus().insertContent(text + ' ').run();
        }
      },
      onStatusChange: setVoiceStatus,
      onError: (err) => { console.error('Voice typing error:', err); setVoiceStatus('error'); },
      onCommand: (cmd) => {
        if (cmd.type === 'punctuation') editor.chain().focus().insertContent(cmd.char).run();
        else if (cmd.type === 'navigation') {
          if (cmd.action === 'newLine' || cmd.action === 'newParagraph') editor.chain().focus().splitBlock().run();
          else if (cmd.action === 'undo') editor.chain().focus().undo().run();
          else if (cmd.action === 'redo') editor.chain().focus().redo().run();
        } else if (cmd.type === 'control' && cmd.action === 'stop') {
          voiceSessionRef.current?.stop();
          voiceSessionRef.current = null;
        }
      },
    });
    voiceSessionRef.current = session;
    session.start();
  }, [editor, voiceStatus]);

  // Cleanup on unmount
  useEffect(() => {
    return () => { voiceSessionRef.current?.stop(); };
  }, []);

  const closeTextColor = useCallback(() => setShowTextColor(false), []);
  const closeHighlightColor = useCallback(() => setShowHighlightColor(false), []);

  // Close columns menu on outside click
  useEffect(() => {
    if (!showColumnsMenu) return;
    const handler = (e: MouseEvent) => {
      if (columnsRef.current && !columnsRef.current.contains(e.target as Node)) {
        setShowColumnsMenu(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showColumnsMenu]);

  // Close the Style (block-type) menu on outside click / Escape
  useEffect(() => {
    if (!showStyleMenu) return;
    const handler = (e: MouseEvent) => {
      if (styleMenuRef.current && !styleMenuRef.current.contains(e.target as Node)) {
        setShowStyleMenu(false);
      }
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setShowStyleMenu(false); };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", onKey);
    };
  }, [showStyleMenu]);

  if (!editor) return null;

  const currentTextColor = editor.getAttributes("textStyle").color || "";
  const currentHighlightColor = editor.getAttributes("highlight").color || "#fef08a";

  const blockLabel =
    editor.isActive("heading", { level: 1 }) ? "Heading 1" :
    editor.isActive("heading", { level: 2 }) ? "Heading 2" :
    editor.isActive("heading", { level: 3 }) ? "Heading 3" :
    editor.isActive("heading", { level: 4 }) ? "Heading 4" :
    editor.isActive("heading", { level: 5 }) ? "Heading 5" :
    editor.isActive("heading", { level: 6 }) ? "Heading 6" :
    "Body text";

  return (
    <div className="fs-ruler" role="toolbar" aria-label="Formatting">
      {/* ── STYLE ─────────────────────────────────────────────── */}
      <div className="fs-tray">
        <span className="fs-tray-label">Style</span>
        {/* Block-type dropdown — H1–H6 folded out of the ruler into a Style menu */}
        <div className="relative" ref={styleMenuRef}>
          <button
            className="fs-style-trigger"
            title="Paragraph style"
            aria-label="Paragraph style"
            aria-haspopup="menu"
            aria-expanded={showStyleMenu}
            onClick={() => setShowStyleMenu((v) => !v)}
          >
            <span>{blockLabel}</span>
            <span className="fs-style-caret" aria-hidden>▾</span>
          </button>
          {showStyleMenu && (
            <div className="fs-style-menu" role="menu">
              <button
                role="menuitem"
                className={`fs-style-item${editor.isActive("paragraph") ? " is-active" : ""}`}
                onClick={() => { editor.chain().focus().setParagraph().run(); setShowStyleMenu(false); }}
              >
                <span>Body text</span><span className="fs-style-kbd">¶</span>
              </button>
              {([1, 2, 3, 4, 5, 6] as const).map((l) => (
                <button
                  key={l}
                  role="menuitem"
                  className={`fs-style-item${editor.isActive("heading", { level: l }) ? " is-active" : ""}`}
                  onClick={() => { editor.chain().focus().toggleHeading({ level: l }).run(); setShowStyleMenu(false); }}
                >
                  <span className={`fs-style-name-h${l <= 3 ? l : 3}`}>Heading {l}</span>
                  <span className="fs-style-kbd">H{l}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <select
          aria-label="Font family"
          value={editor.getAttributes("textStyle").fontFamily || tabFontFamily}
          onChange={(e) => editor.chain().focus().setFontFamily(e.target.value).run()}
          className="fs-select"
          style={{ maxWidth: 128 }}
        >
          {NOTE_FONT_FAMILIES.map((f) => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
          {(settings.customFonts ?? []).map((f) => (
            <option key={f} value={`${f}, sans-serif`}>{f}</option>
          ))}
          {(settings.importedFonts ?? []).map((f) => (
            <option key={f.name} value={`"${f.name}", sans-serif`}>{f.name}</option>
          ))}
        </select>
        <select
          aria-label="Font size"
          value={editor.getAttributes("textStyle").fontSize?.replace("px", "") || String(tabFontSize)}
          onChange={(e) => editor.chain().focus().setFontSize(`${e.target.value}px`).run()}
          className="fs-select"
          style={{ width: 56 }}
        >
          {NOTE_FONT_SIZES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {/* ── TEXT ──────────────────────────────────────────────── */}
      <div className="fs-tray">
        <span className="fs-tray-label">Text</span>
        <FmtBtn active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()} title="Bold (Ctrl+B)">
          <strong>B</strong>
        </FmtBtn>
        <FmtBtn active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()} title="Italic (Ctrl+I)">
          <em>I</em>
        </FmtBtn>
        <FmtBtn active={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()} title="Underline (Ctrl+U)">
          <span className="underline">U</span>
        </FmtBtn>
        <FmtBtn active={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()} title="Strikethrough">
          <span className="line-through">S</span>
        </FmtBtn>

        {/* Text color */}
        <div className="relative">
          <button
            onClick={() => { setShowTextColor((v) => !v); setShowHighlightColor(false); }}
            className={`fs-tool${currentTextColor ? " text-fp-text" : ""}`}
            title="Text Color"
            aria-label="Text Color"
          >
            <span className="flex flex-col items-center leading-none">
              <span style={{ color: currentTextColor || "var(--fp-doc-text)", fontWeight: 700 }}>A</span>
              <span className="w-4 h-[3px] rounded-sm mt-[1px]" style={{ backgroundColor: currentTextColor || "var(--fp-doc-text)" }} />
            </span>
          </button>
          {showTextColor && (
            <ColorPickerPopup
              value={currentTextColor || "#000000"}
              onChange={(c) => editor.chain().focus().setColor(c).run()}
              onReset={() => editor.chain().focus().unsetColor().run()}
              presets={TEXT_COLOR_PRESETS}
              onClose={closeTextColor}
            />
          )}
        </div>

        {/* Highlight */}
        <div className="relative flex items-center">
          <FmtBtn active={editor.isActive("highlight")} onClick={() => editor.chain().focus().toggleHighlight({ color: currentHighlightColor }).run()} title="Highlight">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.5 1.5L14 5l-7 7H3.5V8.5z" stroke="currentColor" strokeWidth="1.3" fill="rgb(234 179 8 / 0.3)" />
              <path d="M3.5 12.5L1.5 14.5" stroke="currentColor" strokeWidth="1.3" />
              <path d="M7 9.5l-3.5 3" stroke="currentColor" strokeWidth="1" />
              <rect x="0.5" y="14" width="15" height="2" rx="0.5" fill={currentHighlightColor === "transparent" ? "var(--fp-border)" : currentHighlightColor} />
            </svg>
          </FmtBtn>
          <button
            onClick={() => { setShowHighlightColor((v) => !v); setShowTextColor(false); }}
            className="w-3 h-[27px] flex items-center justify-center text-fp-text-muted hover:text-fp-text transition-colors -ml-1"
            title="Highlight color"
            aria-label="Highlight color"
          >
            <svg width="6" height="6" viewBox="0 0 8 8" fill="currentColor">
              <path d="M0 2l4 4 4-4z" />
            </svg>
          </button>
          {showHighlightColor && (
            <ColorPickerPopup
              value={currentHighlightColor}
              onChange={(c) => editor.chain().focus().toggleHighlight({ color: c }).run()}
              onReset={() => editor.chain().focus().unsetHighlight().run()}
              presets={HIGHLIGHT_PRESETS}
              onClose={closeHighlightColor}
            />
          )}
        </div>

        {/* Alignment */}
        <FmtBtn active={editor.isActive({ textAlign: "left" })} onClick={() => editor.chain().focus().setTextAlign("left").run()} title="Align Left">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M1 2.5h14M1 6.5h9M1 10.5h12M1 14.5h7" />
          </svg>
        </FmtBtn>
        <FmtBtn active={editor.isActive({ textAlign: "center" })} onClick={() => editor.chain().focus().setTextAlign("center").run()} title="Align Center">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M1 2.5h14M3.5 6.5h9M2 10.5h12M4.5 14.5h7" />
          </svg>
        </FmtBtn>
        <FmtBtn active={editor.isActive({ textAlign: "right" })} onClick={() => editor.chain().focus().setTextAlign("right").run()} title="Align Right">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M1 2.5h14M6 6.5h9M3 10.5h12M8 14.5h7" />
          </svg>
        </FmtBtn>

        {/* Lists */}
        <FmtBtn active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()} title="Bullet List">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="2.5" cy="3.5" r="1.5" fill="currentColor" stroke="none" />
            <circle cx="2.5" cy="8" r="1.5" fill="currentColor" stroke="none" />
            <circle cx="2.5" cy="12.5" r="1.5" fill="currentColor" stroke="none" />
            <path d="M6.5 3.5h8M6.5 8h8M6.5 12.5h8" />
          </svg>
        </FmtBtn>
        <FmtBtn active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()} title="Numbered List">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <text x="0.5" y="5" fontSize="6" fill="currentColor" stroke="none" fontFamily="system-ui" fontWeight="700">1</text>
            <text x="0.5" y="9.5" fontSize="6" fill="currentColor" stroke="none" fontFamily="system-ui" fontWeight="700">2</text>
            <text x="0.5" y="14" fontSize="6" fill="currentColor" stroke="none" fontFamily="system-ui" fontWeight="700">3</text>
            <path d="M6.5 3.5h8M6.5 8h8M6.5 12.5h8" />
          </svg>
        </FmtBtn>

        {/* Blockquote */}
        <FmtBtn active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()} title="Blockquote">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeLinecap="round">
            <path d="M2.5 2v12" strokeWidth="3" />
            <path d="M7 4h7.5M7 8h6M7 12h7" strokeWidth="1.8" />
          </svg>
        </FmtBtn>
      </div>

      {/* ── INSERT ────────────────────────────────────────────── */}
      <div className="fs-tray">
        <span className="fs-tray-label">Insert</span>
        <FmtBtn active={editor.isActive("code")} onClick={() => editor.chain().focus().toggleCode().run()} title="Inline Code">
          <span className="font-mono text-[10px] font-bold">{"`"}</span>
        </FmtBtn>
        <FmtBtn active={editor.isActive("codeBlock")} onClick={() => editor.chain().focus().toggleCodeBlock().run()} title="Code Block">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5.5 2.5L1 8l4.5 5.5M10.5 2.5L15 8l-4.5 5.5" />
          </svg>
        </FmtBtn>
        <FmtBtn active={false} onClick={() => editor.chain().focus().setHorizontalRule().run()} title="Horizontal Rule">
          &mdash;
        </FmtBtn>
        <FmtBtn
          active={false}
          onClick={() => {
            editor.chain().focus().insertSectionBreak().run();
          }}
          title="Insert Section Break (Page Break)"
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M1 8h4M11 8h4" />
            <path d="M6 8h1M9 8h1" strokeDasharray="1 1" />
            <path d="M4 2v4M4 10v4" />
            <path d="M12 2v4M12 10v4" />
          </svg>
        </FmtBtn>
        <FmtBtn active={false} onClick={() => editor.chain().focus().insertEquation().run()} title="Insert Equation (LaTeX)">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 4h6l-3 16h-3" />
            <path d="M14 4h6l-3 16h-3" />
            <path d="M3 12h18" />
          </svg>
        </FmtBtn>

        {/* Columns */}
        <div className="relative" ref={columnsRef}>
          <FmtBtn active={showColumnsMenu} onClick={() => setShowColumnsMenu((v) => !v)} title="Insert Columns">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="7" height="18" rx="1" />
              <rect x="14" y="3" width="7" height="18" rx="1" />
            </svg>
          </FmtBtn>
          {showColumnsMenu && (
            <div className="absolute top-full left-0 mt-1 bg-fp-surface border border-fp-border rounded-lg shadow-xl z-50 py-1 w-[120px]">
              {[2, 3, 4].map((n) => (
                <button
                  key={n}
                  onClick={() => { editor.chain().focus().insertColumns(n).run(); setShowColumnsMenu(false); }}
                  className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-fp-text hover:bg-fp-accent/10 transition-colors"
                >
                  {n} Columns
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Table */}
        <div className="relative" ref={tableMenuRef}>
          <FmtBtn active={showTableMenu || editor.isActive("table")} onClick={() => setShowTableMenu((v) => !v)} title="Table">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
            </svg>
          </FmtBtn>
          {showTableMenu && (
            <div className="absolute top-full left-0 mt-1 bg-fp-surface border border-fp-border rounded-lg shadow-xl z-50 py-1 w-[180px]">
              {!editor.isActive("table") ? (
                <button
                  onClick={() => { editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(); setShowTableMenu(false); }}
                  className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-fp-text hover:bg-fp-accent/10 transition-colors"
                >
                  Insert 3×3 Table
                </button>
              ) : (
                <>
                  <button onClick={() => { editor.chain().focus().addRowBefore().run(); setShowTableMenu(false); }} className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-fp-text hover:bg-fp-accent/10 transition-colors">Insert Row Above</button>
                  <button onClick={() => { editor.chain().focus().addRowAfter().run(); setShowTableMenu(false); }} className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-fp-text hover:bg-fp-accent/10 transition-colors">Insert Row Below</button>
                  <button onClick={() => { editor.chain().focus().addColumnBefore().run(); setShowTableMenu(false); }} className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-fp-text hover:bg-fp-accent/10 transition-colors">Insert Column Left</button>
                  <button onClick={() => { editor.chain().focus().addColumnAfter().run(); setShowTableMenu(false); }} className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-fp-text hover:bg-fp-accent/10 transition-colors">Insert Column Right</button>
                  <div className="border-t border-fp-border my-1" />
                  <button onClick={() => { editor.chain().focus().deleteRow().run(); setShowTableMenu(false); }} className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-fp-text hover:bg-fp-accent/10 transition-colors">Delete Row</button>
                  <button onClick={() => { editor.chain().focus().deleteColumn().run(); setShowTableMenu(false); }} className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-fp-text hover:bg-fp-accent/10 transition-colors">Delete Column</button>
                  <div className="border-t border-fp-border my-1" />
                  <button onClick={() => { editor.chain().focus().mergeCells().run(); setShowTableMenu(false); }} className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-fp-text hover:bg-fp-accent/10 transition-colors">Merge Cells</button>
                  <button onClick={() => { editor.chain().focus().splitCell().run(); setShowTableMenu(false); }} className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-fp-text hover:bg-fp-accent/10 transition-colors">Split Cell</button>
                  <button onClick={() => { editor.chain().focus().toggleHeaderCell().run(); setShowTableMenu(false); }} className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-fp-text hover:bg-fp-accent/10 transition-colors">Toggle Header Cell</button>
                  <div className="border-t border-fp-border my-1" />
                  <button onClick={() => { editor.chain().focus().deleteTable().run(); setShowTableMenu(false); }} className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-fp-text-muted hover:bg-red-500/10 hover:text-red-400 transition-colors">Delete Table</button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Smart Chip */}
        <SmartChipPopup editor={editor} />
      </div>

      {/* ── CITE ──────────────────────────────────────────────── */}
      <div className="fs-tray">
        <span className="fs-tray-label">Cite</span>
        <FmtBtn
          active={false}
          onClick={() => {
            const entries = generateToc(editor as any);
            const tocItems = entries.map((h) => {
              const indent = (h.level - 1) * 16;
              const fontSize = h.level === 1 ? 14 : h.level === 2 ? 13 : 12;
              const weight = h.level === 1 ? 600 : 400;
              return `<div style="padding:2px 0 2px ${indent}px;font-size:${fontSize}px;font-weight:${weight};">${h.text}</div>`;
            });
            const tocHtml = `<div style="padding:12px 16px;border:1px solid var(--fp-border,#444);border-radius:6px;margin:8px 0;">
              <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:var(--fp-text-muted,#888);margin-bottom:6px;font-weight:600;">Table of Contents</div>
              ${tocItems.join('')}
            </div>`;
            editor.chain().focus().insertContent(tocHtml).run();
          }}
          title="Insert Table of Contents"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" />
            <line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" />
          </svg>
        </FmtBtn>
        <FmtBtn active={false} onClick={() => setShowBibliography(true)} title="Open Bibliography">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M20 22H6.5a2.5 2.5 0 0 1 0-5H20z" />
            <path d="M20 2H6a2 2 0 0 0-2 2v13" />
          </svg>
        </FmtBtn>
        <FmtBtn
          active={false}
          onClick={() => {
            const name = prompt("Merge field name:", "recipient_name") || "merge_field";
            (editor.commands as any).insertMergeField?.(name);
          }}
          title="Insert Merge Field"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 4h18" />
            <path d="M3 10h18" />
            <path d="M3 16h18" />
            <path d="M7 4v12" />
          </svg>
        </FmtBtn>
        <FmtBtn active={false} onClick={() => editor.chain().focus().insertFootnote().run()} title="Insert Footnote">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <text x="3" y="11" fontSize="10" fill="currentColor" stroke="none" fontFamily="serif" fontStyle="italic">f</text>
            <text x="9" y="7" fontSize="6" fill="currentColor" stroke="none" fontFamily="system-ui" fontWeight="700">n</text>
          </svg>
        </FmtBtn>
      </div>

      {/* ── REVIEW ────────────────────────────────────────────── */}
      <div className="fs-tray">
        <span className="fs-tray-label">Review</span>
        <FmtBtn active={!!activeTab?.suggestingMode} onClick={() => toggleSuggestingMode()} title="Toggle Suggesting Mode (Ctrl+Shift+E)">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
        </FmtBtn>
        <FmtBtn active={showSuggestingPanel} onClick={toggleSuggestingPanel} title="Toggle Suggestions Panel">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
          </svg>
        </FmtBtn>
      </div>

      {/* ── Right utility tray: page setup + voice ────────────── */}
      <div className="fs-tray fs-tray--right">
        <button
          ref={pageSetupBtnRef}
          onClick={() => setShowPageSetup((v) => !v)}
          title="Page Setup"
          aria-label="Page Setup"
          className={`fs-tool fs-tool--wide${showPageSetup ? " is-active" : ""}`}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <rect x="2" y="1" width="12" height="14" rx="1" />
            <path d="M5 4.5h6M5 7.5h6M5 10.5h4" />
          </svg>
          <span className="text-xs">Page</span>
        </button>
        {voiceSupported && (
          <FmtBtn
            active={voiceStatus === 'listening'}
            onClick={toggleVoiceTyping}
            title={getVoiceConsent() === 'declined' ? 'Voice typing is off because it sends audio to an online service. You can turn it on in About FluxSlate.' : voiceStatus === 'listening' ? 'Stop Voice Typing' : 'Start Voice Typing (Web Speech API)'}
          >
            {voiceStatus === 'listening' ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="none" className="animate-pulse">
                <path d="M12 14a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v4a4 4 0 0 0 4 4z" />
                <path d="M8 13a5 5 0 0 0 8 0M12 18v3M9 21h6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 14a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v4a4 4 0 0 0 4 4z" />
                <path d="M8 13a5 5 0 0 0 8 0M12 18v3M9 21h6" />
              </svg>
            )}
          </FmtBtn>
        )}
      </div>

      {showPageSetup && (
        <PageSetup
          onClose={() => setShowPageSetup(false)}
          anchorRect={pageSetupBtnRef.current?.getBoundingClientRect() ?? null}
        />
      )}
      {showBibliography && (
        <BibliographyDialog editor={editor} onClose={() => setShowBibliography(false)} />
      )}
    </div>
  );
}

function FmtBtn({
  active,
  onClick,
  title,
  children,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={`fs-tool${active ? " is-active" : ""}`}
    >
      {children}
    </button>
  );
}
