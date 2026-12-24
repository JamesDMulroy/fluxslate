import { useState, useCallback, useRef, useEffect } from "react";
import type { Editor } from "@tiptap/react";
import type { SmartChipType } from "../types";

interface SmartChipPopupProps {
  editor: Editor | null;
}

interface ChipOption {
  type: SmartChipType;
  label: string;
  icon: React.ReactNode;
}

const CHIP_OPTIONS: ChipOption[] = [
  {
    type: "mention",
    label: "Mention (@)",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    ),
  },
  {
    type: "date",
    label: "Date",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
  {
    type: "link",
    label: "Link",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
      </svg>
    ),
  },
];

export function SmartChipPopup({ editor }: SmartChipPopupProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<SmartChipType | null>(null);
  const [inputValue, setInputValue] = useState("");
  const [dateValue, setDateValue] = useState(() => new Date().toISOString().split("T")[0]);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (mode && inputRef.current) {
      inputRef.current.focus();
    }
  }, [mode]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(e.target as Node)) {
        setOpen(false);
        setMode(null);
      }
    };
    const keyHandler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setMode(null);
      }
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", keyHandler);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", keyHandler);
    };
  }, [open]);

  const handleInsert = useCallback(
    (type: SmartChipType, value: string, display: string) => {
      if (!editor) return;
      editor.chain().focus().insertSmartChip(type, value, display).run();
      setOpen(false);
      setMode(null);
      setInputValue("");
    },
    [editor]
  );

  const handleSelectType = useCallback((type: SmartChipType) => {
    if (type === "date") {
      setMode("date");
    } else {
      setMode(type);
    }
  }, []);

  const handleSubmit = useCallback(() => {
    if (!mode) return;
    if (mode === "mention") {
      if (!inputValue.trim()) return;
      handleInsert("mention", inputValue.trim(), `@${inputValue.trim()}`);
    } else if (mode === "date") {
      const d = new Date(dateValue + "T00:00:00");
      const display = d.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      handleInsert("date", dateValue, display);
    } else if (mode === "link") {
      if (!inputValue.trim()) return;
      const url = inputValue.trim();
      // Try to extract domain for display
      let display = url;
      try {
        const u = new URL(url.startsWith("http") ? url : `https://${url}`);
        display = u.hostname + (u.pathname !== "/" ? u.pathname : "");
      } catch {
        display = url;
      }
      handleInsert("link", url, display);
    }
  }, [mode, inputValue, dateValue, handleInsert]);

  return (
    <div className="relative" ref={popupRef}>
      <button
        onClick={() => setOpen(!open)}
        title="Insert Smart Chip"
        className={`flex items-center justify-center w-8 h-8 rounded text-xs font-medium transition-all duration-100
          ${open ? "bg-fp-accent/20 text-fp-accent" : "text-fp-text-secondary hover:bg-fp-surface hover:text-fp-text"}`}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 8v4l3 3" />
        </svg>
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 bg-fp-surface border border-fp-border rounded-lg shadow-xl z-50 w-[240px]">
          {!mode ? (
            <div className="py-1">
              {CHIP_OPTIONS.map((opt) => (
                <button
                  key={opt.type}
                  onClick={() => handleSelectType(opt.type)}
                  className="flex items-center gap-2 w-full px-3 py-2 text-xs text-fp-text hover:bg-fp-accent/10 transition-colors"
                >
                  <span className="text-fp-text-muted">{opt.icon}</span>
                  {opt.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="p-3">
              <div className="text-xs text-fp-text-muted mb-2 capitalize">
                {mode === "mention" ? "Name" : mode === "date" ? "Date" : "URL"}
              </div>
              {mode === "date" ? (
                <input
                  ref={inputRef}
                  type="date"
                  value={dateValue}
                  onChange={(e) => setDateValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSubmit();
                  }}
                  className="w-full bg-fp-bg border border-fp-border rounded px-2 py-1.5 text-xs text-fp-text focus:outline-none focus:ring-1 focus:ring-fp-accent"
                />
              ) : (
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSubmit();
                  }}
                  placeholder={mode === "mention" ? "Enter name..." : "https://..."}
                  className="w-full bg-fp-bg border border-fp-border rounded px-2 py-1.5 text-xs text-fp-text focus:outline-none focus:ring-1 focus:ring-fp-accent"
                />
              )}
              <div className="flex justify-end gap-2 mt-2">
                <button
                  onClick={() => {
                    setMode(null);
                    setInputValue("");
                  }}
                  className="px-2 py-1 text-xs text-fp-text-muted hover:text-fp-text transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={handleSubmit}
                  className="px-3 py-1 bg-fp-accent text-white text-xs font-medium rounded hover:opacity-90 transition-opacity"
                >
                  Insert
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
