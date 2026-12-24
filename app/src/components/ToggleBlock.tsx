import { useState, useCallback } from "react";
import { NodeViewWrapper } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";

export function ToggleBlock({ node, updateAttributes, selected }: NodeViewProps) {
  const title = (node.attrs.title as string) || "";
  const content = (node.attrs.content as string) || "";
  const expanded = node.attrs.expanded as boolean;

  const [editTitle, setEditTitle] = useState(title);
  const [editContent, setEditContent] = useState(content);

  const commitTitle = useCallback(() => {
    updateAttributes({ title: editTitle });
  }, [editTitle, updateAttributes]);

  const commitContent = useCallback(() => {
    updateAttributes({ content: editContent });
  }, [editContent, updateAttributes]);

  const toggleExpanded = useCallback(() => {
    updateAttributes({ expanded: !expanded });
  }, [expanded, updateAttributes]);

  return (
    <NodeViewWrapper
      className={`toggle-block my-2 rounded-lg border border-fp-border bg-fp-surface/50 ${
        selected ? "ring-1 ring-fp-accent" : ""
      }`}
      data-type="toggle"
    >
      {/* Header — clickable to expand/collapse */}
      <div
        className="flex items-center gap-2 px-3 py-2 cursor-pointer select-none hover:bg-fp-surface/80 rounded-t-lg transition-colors"
        onClick={toggleExpanded}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="currentColor"
          className={`flex-shrink-0 text-fp-text-muted transition-transform duration-150 ${
            expanded ? "rotate-90" : ""
          }`}
        >
          <path d="M4.5 2l5 5-5 5z" />
        </svg>
        <input
          value={editTitle}
          onChange={(e) => setEditTitle(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitTitle();
            }
            e.stopPropagation();
          }}
          onClick={(e) => e.stopPropagation()}
          className="flex-1 bg-transparent border-none text-sm font-medium text-fp-text focus:outline-none placeholder:text-fp-text-muted"
          placeholder="Toggle heading..."
        />
      </div>

      {/* Collapsible content */}
      {expanded && (
        <div className="px-3 pb-3 pl-8 border-t border-fp-border/50">
          <textarea
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            onBlur={commitContent}
            onKeyDown={(e) => e.stopPropagation()}
            className="w-full bg-transparent border-none text-sm text-fp-text focus:outline-none resize-none mt-2 min-h-[48px]"
            placeholder="Toggle content..."
            rows={3}
          />
        </div>
      )}
    </NodeViewWrapper>
  );
}
