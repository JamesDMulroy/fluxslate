import { NodeViewWrapper } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";

export function SmartChip({ node, selected }: NodeViewProps) {
  const chipType = (node.attrs.chipType as string) ?? "mention";
  const value = (node.attrs.value as string) ?? "";
  const display = (node.attrs.display as string) ?? value;

  const getChipStyle = () => {
    switch (chipType) {
      case "mention":
        return {
          bg: "bg-[var(--fp-accent-soft)]",
          border: "border-[var(--fp-accent)]",
          text: "text-[var(--fp-accent-hover)]",
          icon: (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          ),
        };
      case "date":
        return {
          bg: "bg-amber-500/15",
          border: "border-amber-500/30",
          text: "text-amber-400",
          icon: (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          ),
        };
      case "link":
        return {
          bg: "bg-emerald-500/15",
          border: "border-emerald-500/30",
          text: "text-emerald-400",
          icon: (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
          ),
        };
      default:
        return {
          bg: "bg-gray-500/15",
          border: "border-gray-500/30",
          text: "text-gray-400",
          icon: null,
        };
    }
  };

  const style = getChipStyle();

  return (
    <NodeViewWrapper
      as="span"
      data-type="smart-chip"
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs font-medium border cursor-default
        ${style.bg} ${style.border} ${style.text}
        ${selected ? "ring-1 ring-[var(--fp-accent)]" : ""}
      `}
      title={chipType === "link" ? value : `${chipType}: ${value}`}
    >
      {style.icon}
      <span>{display}</span>
    </NodeViewWrapper>
  );
}
