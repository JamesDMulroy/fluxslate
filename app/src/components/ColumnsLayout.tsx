import { useState, useRef, useCallback } from "react";
import { NodeViewWrapper } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";

export function ColumnsLayout({ node, updateAttributes, selected }: NodeViewProps) {
  const count = (node.attrs.count as number) ?? 2;
  let widths: number[];
  try {
    widths = JSON.parse(node.attrs.widths as string);
    if (!Array.isArray(widths) || widths.length !== count) {
      widths = Array(count).fill(100 / count);
    }
  } catch {
    widths = Array(count).fill(100 / count);
  }

  let contents: string[];
  try {
    contents = JSON.parse(node.attrs.contents as string);
    if (!Array.isArray(contents) || contents.length !== count) {
      contents = Array(count).fill("");
    }
  } catch {
    contents = Array(count).fill("");
  }

  const [dragging, setDragging] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widthsRef = useRef(widths);
  widthsRef.current = widths;

  const handleDividerDown = useCallback(
    (e: React.PointerEvent, dividerIndex: number) => {
      e.preventDefault();
      e.stopPropagation();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setDragging(dividerIndex);
    },
    []
  );

  const handleDividerMove = useCallback(
    (e: React.PointerEvent) => {
      if (dragging === null || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const totalWidth = rect.width;
      const pct = (relX / totalWidth) * 100;

      // Calculate the percentage position that divider should be at
      const leftColIndex = dragging;
      const rightColIndex = dragging + 1;

      // Sum of all columns before left
      let sumBefore = 0;
      for (let i = 0; i < leftColIndex; i++) sumBefore += widthsRef.current[i];

      // Sum of left + right
      const combinedWidth =
        widthsRef.current[leftColIndex] + widthsRef.current[rightColIndex];
      const newLeft = Math.max(10, Math.min(combinedWidth - 10, pct - sumBefore));
      const newRight = combinedWidth - newLeft;

      const newWidths = [...widthsRef.current];
      newWidths[leftColIndex] = newLeft;
      newWidths[rightColIndex] = newRight;
      widthsRef.current = newWidths;
      updateAttributes({ widths: JSON.stringify(newWidths) });
    },
    [dragging, updateAttributes]
  );

  const handleDividerUp = useCallback(() => {
    setDragging(null);
  }, []);

  const updateColumnContent = useCallback(
    (index: number, value: string) => {
      const newContents = [...contents];
      newContents[index] = value;
      updateAttributes({ contents: JSON.stringify(newContents) });
    },
    [contents, updateAttributes]
  );

  const changeColumnCount = useCallback(
    (newCount: number) => {
      const clampedCount = Math.max(2, Math.min(4, newCount));
      const newWidths = Array(clampedCount).fill(100 / clampedCount);
      const newContents = Array(clampedCount)
        .fill("")
        .map((_, i) => contents[i] ?? "");
      updateAttributes({
        count: clampedCount,
        widths: JSON.stringify(newWidths),
        contents: JSON.stringify(newContents),
      });
    },
    [contents, updateAttributes]
  );

  return (
    <NodeViewWrapper
      data-type="columns"
      className={`columns-layout my-3 rounded-lg border transition-colors ${
        selected
          ? "border-[var(--fp-accent)] bg-[var(--fp-accent)]/5"
          : "border-[var(--fp-border)]"
      }`}
    >
      {/* Column count controls */}
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-[var(--fp-border)] bg-[var(--fp-bg-tertiary)]/50 rounded-t-lg">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="text-[var(--fp-text-muted)] flex-shrink-0"
        >
          <rect x="3" y="3" width="7" height="18" rx="1" />
          <rect x="14" y="3" width="7" height="18" rx="1" />
        </svg>
        <span className="text-xs text-[var(--fp-text-muted)]">Columns</span>
        <div className="flex items-center gap-1 ml-auto">
          {[2, 3, 4].map((n) => (
            <button
              key={n}
              onClick={() => changeColumnCount(n)}
              className={`w-6 h-6 rounded text-xs font-medium transition-colors ${
                count === n
                  ? "bg-[var(--fp-accent)]/20 text-[var(--fp-accent)]"
                  : "text-[var(--fp-text-muted)] hover:bg-[var(--fp-surface)]"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {/* Columns */}
      <div
        ref={containerRef}
        className="flex relative"
        style={{ minHeight: 80 }}
        onPointerMove={handleDividerMove}
        onPointerUp={handleDividerUp}
      >
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="flex" style={{ width: `${widths[i]}%` }}>
            {/* Column content */}
            <div className="flex-1 p-3">
              <textarea
                value={contents[i] ?? ""}
                onChange={(e) => updateColumnContent(i, e.target.value)}
                className="w-full min-h-[60px] bg-transparent border-none text-sm text-[var(--fp-doc-text)] focus:outline-none resize-y placeholder:text-[var(--fp-text-muted)]"
                placeholder={`Column ${i + 1}`}
              />
            </div>

            {/* Divider handle */}
            {i < count - 1 && (
              <div
                onPointerDown={(e) => handleDividerDown(e, i)}
                className={`w-1 cursor-col-resize flex-shrink-0 transition-colors ${
                  dragging === i
                    ? "bg-[var(--fp-accent)]"
                    : "bg-[var(--fp-border)] hover:bg-[var(--fp-accent)]/50"
                }`}
                style={{ touchAction: "none" }}
              />
            )}
          </div>
        ))}
      </div>
    </NodeViewWrapper>
  );
}
