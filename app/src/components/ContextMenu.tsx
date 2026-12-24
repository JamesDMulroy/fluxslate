import { useEffect, useRef } from "react";

export interface ContextMenuItem {
  label: string;
  action: () => void;
  disabled?: boolean;
  separator?: boolean;
}

interface ContextMenuProps {
  items: ContextMenuItem[];
  x: number;
  y: number;
  onClose: () => void;
}

export function ContextMenu({ items, x, y, onClose }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("mousedown", handleClick);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("mousedown", handleClick);
      window.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  // Clamp position to keep menu within viewport
  const style: React.CSSProperties = {
    position: "fixed",
    left: Math.min(x, window.innerWidth - 200),
    top: Math.min(y, window.innerHeight - items.length * 32 - 16),
    zIndex: 100,
  };

  return (
    <div ref={menuRef} style={style} className="min-w-[160px] bg-fp-bg-secondary border border-fp-border rounded-lg shadow-2xl py-1 overflow-hidden">
      {items.map((item, i) =>
        item.separator ? (
          <div key={i} className="h-px bg-fp-border my-1" />
        ) : (
          <button
            key={i}
            onClick={() => {
              if (!item.disabled) {
                item.action();
                onClose();
              }
            }}
            disabled={item.disabled}
            className={`w-full text-left px-3 py-1.5 text-xs transition-colors
              ${item.disabled
                ? "text-fp-text-muted cursor-default"
                : "text-fp-text-secondary hover:bg-fp-accent/15 hover:text-fp-text"
              }`}
          >
            {item.label}
          </button>
        )
      )}
    </div>
  );
}
