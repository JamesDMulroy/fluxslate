import type { WorkspaceOutlineItem } from "../store/workspaceSlice";

interface OutlineProps {
  items: WorkspaceOutlineItem[];
  onSelect: (position: number) => void;
}

const ROMAN: Array<[number, string]> = [
  [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"],
];

function toRoman(n: number): string {
  let out = "";
  let value = n;
  for (const [num, sym] of ROMAN) {
    while (value >= num) {
      out += sym;
      value -= num;
    }
  }
  return out || String(n);
}

export function clampOutlineLevel(level: number): number {
  if (!Number.isFinite(level)) return 1;
  return Math.min(6, Math.max(1, Math.floor(level)));
}

export function Outline({ items, onSelect }: OutlineProps) {
  return (
    <aside className="flex h-full w-64 flex-col border-l border-fp-border bg-fp-bg-secondary">
      <div className="border-b border-fp-border px-4 py-3">
        <div className="fs-shelf-head">Contents</div>
        <div className="mt-1 text-sm italic text-fp-text-secondary" style={{ fontFamily: "var(--font-display)" }}>
          Contents gather as the page takes shape.
        </div>
      </div>
      <div className="flex-1 overflow-auto px-2 py-3">
        {items.length === 0 ? (
          <div className="px-2 text-sm text-fp-text-muted">
            No headings yet — add one to open the table of contents.
          </div>
        ) : null}
        <div className="space-y-0.5">
          {items.map((item, index) => (
            <button
              key={item.id}
              className="fs-contents-item"
              style={{ paddingLeft: `${(clampOutlineLevel(item.level) - 1) * 14 + 10}px` }}
              onClick={() => onSelect(item.position)}
            >
              <span className="fs-contents-folio">{toRoman(index + 1)}</span>
              <span className="fs-contents-text">{item.text}</span>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
