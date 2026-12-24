import { useState, useCallback } from "react";
import { NodeViewWrapper } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";

const CALLOUT_CONFIG: Record<string, { emoji: string; border: string; bg: string }> = {
  info:    { emoji: "\u2139\uFE0F", border: "border-[var(--fp-accent)]", bg: "bg-[var(--fp-accent-soft)]" },
  warning: { emoji: "\u26A0\uFE0F", border: "border-yellow-500", bg: "bg-yellow-500/10" },
  success: { emoji: "\u2705",       border: "border-green-500",  bg: "bg-green-500/10" },
  error:   { emoji: "\u274C",       border: "border-red-500",    bg: "bg-red-500/10" },
};

const TYPES = Object.keys(CALLOUT_CONFIG);

export function CalloutBlock({ node, updateAttributes, selected }: NodeViewProps) {
  const type = (node.attrs.type as string) || "info";
  const text = (node.attrs.text as string) || "";
  const [editValue, setEditValue] = useState(text);
  const cfg = CALLOUT_CONFIG[type] || CALLOUT_CONFIG.info;

  const commitEdit = useCallback(() => {
    updateAttributes({ text: editValue });
  }, [editValue, updateAttributes]);

  return (
    <NodeViewWrapper
      className={`callout-block my-3 rounded-lg border-l-4 ${cfg.border} ${cfg.bg} ${
        selected ? "ring-2 ring-[var(--fp-accent,#c0865a)]" : ""
      }`}
      data-type="callout"
    >
      <div className="flex items-start gap-3 px-4 py-3">
        <span className="text-lg leading-none mt-0.5 select-none">{cfg.emoji}</span>
        <div className="flex-1 min-w-0">
          <textarea
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={commitEdit}
            className="w-full bg-transparent border-none text-sm text-[var(--fp-doc-text,#1a1a2e)] focus:outline-none resize-none placeholder:text-[var(--fp-text-muted,#888)]"
            placeholder={`${type.charAt(0).toUpperCase() + type.slice(1)} message...`}
            rows={2}
          />
        </div>
        <div className="flex gap-1 flex-shrink-0">
          {TYPES.map((t) => (
            <button
              key={t}
              onClick={() => updateAttributes({ type: t })}
              className={`w-6 h-6 flex items-center justify-center rounded text-xs transition-opacity ${
                type === t ? "opacity-100 ring-1 ring-current" : "opacity-40 hover:opacity-70"
              }`}
              title={t.charAt(0).toUpperCase() + t.slice(1)}
            >
              {CALLOUT_CONFIG[t].emoji}
            </button>
          ))}
        </div>
      </div>
    </NodeViewWrapper>
  );
}
