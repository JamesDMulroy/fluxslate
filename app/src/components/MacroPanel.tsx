import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { useMacroStore } from "../store/macroStore";
import { macroInsertContent, macroPlainText, type Macro } from "../lib/macros";
import { RecordDot, Repeat, Trash2, X } from "../lib/icons";

interface MacroPanelProps {
  onClose: () => void;
  /** Returns the currently-active editor (code or rich) via the editor handle. */
  getActiveEditor: () => Editor | null;
}

const previewOf = (macro: Macro): string => {
  const text = macroPlainText(macro).replace(/\n/g, "⏎");
  return text.length > 40 ? `${text.slice(0, 40)}…` : text;
};

/**
 * Macro recorder — record a sequence of editor insertions into a named macro,
 * then replay it into the active editor.
 *
 * Rendered as a NON-modal floating card (top-right) so the user can keep typing
 * into the editor while recording — the transaction capture that feeds this
 * panel lives at App level (always mounted), independent of this panel's
 * visibility. Replay writes through the editor's public `insertContent` command.
 * Nothing here modifies the frozen editor.
 */
export function MacroPanel({ onClose, getActiveEditor }: MacroPanelProps) {
  const {
    macros,
    recording,
    recordedFragments,
    startRecording,
    stopRecording,
    discardRecording,
    saveRecording,
    deleteMacro,
  } = useMacroStore();

  const [name, setName] = useState("");
  const nameRef = useRef<HTMLInputElement | null>(null);
  const recordedText = recordedFragments.join("");
  const hasEditor = !!getActiveEditor();

  // Focus the name input once a recording finishes with captured content.
  useEffect(() => {
    if (!recording && recordedText.length > 0) nameRef.current?.focus();
  }, [recording, recordedText.length]);

  const replay = (macro: Macro) => {
    const editor = getActiveEditor();
    if (!editor) return;
    // Insert as explicit ProseMirror text nodes — NOT a raw string, which TipTap
    // would parse as HTML and mangle any `<`, `>`, `&` in the recorded text.
    const content = macroInsertContent(macroPlainText(macro), editor.isActive("codeBlock"));
    if (content.length === 0) return;
    editor.chain().focus().insertContent(content).run();
  };

  const handleSave = () => {
    const saved = saveRecording(name);
    if (saved) setName("");
  };

  return (
    <div
      className="fixed right-4 top-20 z-50 flex max-h-[75vh] w-80 flex-col overflow-hidden rounded-2xl border border-fp-border bg-fp-surface shadow-[0_28px_80px_-24px_rgba(0,0,0,0.7)]"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
      data-testid="macro-panel"
      role="dialog"
      aria-label="Macros"
    >
      <div className="flex items-center justify-between border-b border-fp-border bg-fp-bg-secondary/60 px-4 py-3">
        <div>
          <div className="text-[10px] uppercase tracking-[0.28em] text-fp-text-muted">Automate</div>
          <div className="editor-wordmark text-[16px] text-fp-text">Macros</div>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1.5 text-fp-text-muted transition-colors hover:bg-fp-surface hover:text-fp-text"
          aria-label="Close macros"
          title="Close"
        >
          <X size={16} />
        </button>
      </div>

      {/* Record / capture controls */}
      <div className="border-b border-fp-border bg-fp-bg-secondary/25 px-4 py-3.5">
        {!recording && recordedText.length === 0 ? (
          <div className="flex flex-col gap-2">
            <button
              data-testid="macro-record"
              onClick={startRecording}
              disabled={!hasEditor}
              className="inline-flex w-fit items-center gap-2 rounded-lg border border-fp-accent bg-fp-accent-soft px-3 py-1.5 text-[12px] text-fp-accent-hover transition-colors hover:bg-fp-accent-strong disabled:cursor-not-allowed disabled:opacity-40"
              title={hasEditor ? "Start recording" : "Open a note or file to record"}
            >
              <RecordDot size={15} /> Record
            </button>
            <span className="text-[11px] text-fp-text-muted">
              {hasEditor ? "Records what you type into the active editor." : "Open a note or file to record a macro."}
            </span>
          </div>
        ) : null}

        {recording ? (
          <div className="flex items-center gap-3">
            <button
              data-testid="macro-stop"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 rounded-lg border border-fp-border px-3 py-1.5 text-[12px] text-fp-text transition-colors hover:bg-fp-surface"
              title="Stop recording"
            >
              <span className="h-2.5 w-2.5 rounded-[2px] bg-rose-400" aria-hidden /> Stop
            </button>
            <span data-testid="macro-recording-indicator" className="inline-flex items-center gap-1.5 text-[11px] text-fp-text-secondary">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" aria-hidden />
              Recording · {recordedText.length} {recordedText.length === 1 ? "char" : "chars"}
            </span>
          </div>
        ) : null}

        {!recording && recordedText.length > 0 ? (
          <div className="flex flex-col gap-2.5">
            <div className="text-[11px] text-fp-text-muted">
              Captured {recordedText.length} {recordedText.length === 1 ? "character" : "characters"}. Name it to save.
            </div>
            <input
              ref={nameRef}
              data-testid="macro-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && name.trim()) {
                  e.preventDefault();
                  handleSave();
                }
              }}
              placeholder="Macro name…"
              className="w-full rounded-lg border border-fp-border bg-fp-bg-tertiary px-3 py-1.5 text-[13px] text-fp-text outline-none transition-colors placeholder:text-fp-text-muted focus:border-fp-accent focus:bg-fp-bg"
            />
            <div className="flex items-center gap-2.5">
              <button
                data-testid="macro-save"
                onClick={handleSave}
                disabled={!name.trim()}
                className="rounded-lg border border-fp-accent bg-fp-accent-soft px-3 py-1.5 text-[12px] text-fp-accent-hover transition-colors hover:bg-fp-accent-strong disabled:cursor-not-allowed disabled:opacity-40"
              >
                Save macro
              </button>
              <button
                data-testid="macro-discard"
                onClick={() => {
                  discardRecording();
                  setName("");
                }}
                className="rounded-lg border border-fp-border px-3 py-1.5 text-[12px] text-fp-text-muted transition-colors hover:bg-fp-surface hover:text-fp-text"
              >
                Discard
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Saved macros */}
      <div className="min-h-0 flex-1 overflow-auto p-2" data-testid="macro-list">
        {macros.length === 0 ? (
          <div className="px-4 py-6 text-center text-[13px] text-fp-text-muted">No saved macros yet.</div>
        ) : null}
        {macros.map((macro) => (
          <div
            key={macro.id}
            data-testid="macro-item"
            data-macro-name={macro.name}
            className="group flex items-center gap-2 rounded-lg px-2.5 py-2 transition-colors hover:bg-fp-bg-secondary/70"
          >
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium text-fp-text">{macro.name}</div>
              <div className="truncate font-mono text-[11px] text-fp-text-muted">{previewOf(macro)}</div>
            </div>
            <button
              data-testid="macro-replay"
              onClick={() => replay(macro)}
              disabled={!hasEditor}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-fp-border px-2.5 py-1 text-[11px] text-fp-text-secondary transition-colors hover:border-fp-accent/50 hover:text-fp-text disabled:cursor-not-allowed disabled:opacity-40"
              title={hasEditor ? "Replay into the active editor" : "Open a note or file to replay"}
            >
              <Repeat size={14} /> Replay
            </button>
            <button
              data-testid="macro-delete"
              onClick={() => deleteMacro(macro.id)}
              className="shrink-0 rounded-lg p-1.5 text-fp-text-muted transition-colors hover:bg-fp-surface hover:text-rose-400"
              aria-label={`Delete macro ${macro.name}`}
              title="Delete macro"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
