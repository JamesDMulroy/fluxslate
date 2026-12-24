import { useState, useRef, useEffect, useCallback } from "react";
import { NodeViewWrapper } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";
import katex from "katex";

export function EquationBlock({ node, updateAttributes, selected }: NodeViewProps) {
  const latex = (node.attrs.latex as string) ?? "";
  const [editing, setEditing] = useState(!latex);
  const [editValue, setEditValue] = useState(latex);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const renderRef = useRef<HTMLDivElement | null>(null);

  // Render KaTeX
  useEffect(() => {
    if (!renderRef.current || editing) return;
    try {
      katex.render(latex, renderRef.current, {
        displayMode: true,
        throwOnError: false,
        output: "html",
      });
    } catch {
      if (renderRef.current) {
        renderRef.current.textContent = latex || "Empty equation";
      }
    }
  }, [latex, editing]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const commitEdit = useCallback(() => {
    updateAttributes({ latex: editValue });
    setEditing(false);
  }, [editValue, updateAttributes]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        commitEdit();
      }
      if (e.key === "Escape") {
        setEditValue(latex);
        setEditing(false);
      }
    },
    [commitEdit, latex]
  );

  return (
    <NodeViewWrapper
      className={`equation-block my-3 rounded-lg border transition-colors ${
        selected
          ? "border-[var(--fp-accent)] bg-[var(--fp-accent)]/5"
          : "border-[var(--fp-border)] bg-[var(--fp-bg-tertiary)]/50"
      }`}
      data-type="equation"
    >
      {editing ? (
        <div className="p-3">
          <div className="flex items-center gap-2 mb-2">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="text-[var(--fp-accent)] flex-shrink-0"
            >
              <path d="M4 4h6l-3 16h-3" />
              <path d="M14 4h6l-3 16h-3" />
              <path d="M3 12h18" />
            </svg>
            <span className="text-xs text-[var(--fp-text-muted)]">
              LaTeX Equation (Enter to confirm, Shift+Enter for newline)
            </span>
          </div>
          <textarea
            ref={inputRef}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={commitEdit}
            rows={3}
            className="w-full bg-[var(--fp-bg)] border border-[var(--fp-border)] rounded px-3 py-2 text-sm font-mono text-[var(--fp-text)] focus:outline-none focus:ring-1 focus:ring-[var(--fp-accent)] resize-y"
            placeholder="Enter LaTeX (e.g., \frac{a}{b})"
            spellCheck={false}
          />
        </div>
      ) : (
        <div
          className="p-4 cursor-pointer min-h-[40px] flex items-center justify-center"
          onDoubleClick={() => {
            setEditValue(latex);
            setEditing(true);
          }}
          title="Double-click to edit equation"
        >
          <div ref={renderRef} className="katex-display-block" />
        </div>
      )}
    </NodeViewWrapper>
  );
}
