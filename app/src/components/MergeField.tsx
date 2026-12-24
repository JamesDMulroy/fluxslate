import { NodeViewWrapper } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";
import { useAppStore } from "../store/appStore";

export function MergeField({ node, selected }: NodeViewProps) {
  const name = (node.attrs.name as string) ?? "";
  const { dataSource, previewRow } = useAppStore((s) => s.mailMerge);

  const value = dataSource ? (dataSource.rows[previewRow]?.[name] ?? "") : "";

  // Fallback display: show {{name}} if no data loaded
  const display = value && value.length > 0 ? value : `{{${name}}}`;

  return (
    <NodeViewWrapper
      as="span"
      data-type="merge-field"
      title={value ? `${name}: ${value}` : name}
      className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-xs font-medium border cursor-default align-baseline
        bg-emerald-500/15 border-emerald-500/30 text-emerald-400
        ${selected ? "ring-1 ring-[var(--fp-accent)]" : ""}
      `}
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mr-1">
        <path d="M3 7h18M3 12h18M3 17h18" />
      </svg>
      <span className="font-mono">{display}</span>
    </NodeViewWrapper>
  );
}

