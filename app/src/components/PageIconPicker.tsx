import { useRef, useEffect } from "react";

const EMOJI_CATEGORIES: { label: string; emojis: string[] }[] = [
  {
    label: "Documents",
    emojis: ["📄", "📝", "📋", "📑", "📖", "📚", "📓", "📒", "📕", "📗", "📘", "📙", "🗒️", "🗂️", "🗃️", "🗄️"],
  },
  {
    label: "Objects",
    emojis: ["💡", "🔑", "🔒", "🔧", "⚙️", "🛠️", "💻", "🖥️", "📱", "🎯", "🏷️", "📌", "📎", "✂️", "🔍", "🔬"],
  },
  {
    label: "Symbols",
    emojis: ["⭐", "🌟", "💫", "✨", "🔥", "💧", "🌈", "⚡", "❤️", "💎", "🎨", "🎭", "🎪", "🎵", "🎬", "🏆"],
  },
  {
    label: "Nature",
    emojis: ["🌲", "🌸", "🍀", "🌻", "🌺", "🍁", "🌊", "🏔️", "☀️", "🌙", "⛅", "❄️", "🦋", "🐝", "🌍", "🌵"],
  },
  {
    label: "People",
    emojis: ["👤", "👥", "🧑‍💻", "🧑‍🔬", "🧑‍🎨", "🧑‍🏫", "🧑‍⚕️", "🧑‍🔧", "🤖", "👾", "🎅", "🧙", "🦸", "🧑‍🚀", "🧑‍✈️", "🕵️"],
  },
  {
    label: "Food",
    emojis: ["☕", "🍵", "🧃", "🍕", "🍔", "🌮", "🍣", "🎂", "🍎", "🍊", "🍋", "🍇", "🥑", "🌶️", "🍯", "🧁"],
  },
];

interface PageIconPickerProps {
  currentIcon?: string;
  onSelect: (emoji: string | undefined) => void;
  onClose: () => void;
}

export function PageIconPicker({ currentIcon, onSelect, onClose }: PageIconPickerProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="absolute z-50 bg-fp-surface border border-fp-border rounded-lg shadow-xl p-3 w-[280px]"
      style={{ top: "100%", left: 0, marginTop: 4 }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-fp-text">Page Icon</span>
        {currentIcon && (
          <button
            onClick={() => onSelect(undefined)}
            className="text-[10px] text-fp-text-muted hover:text-red-400 transition-colors"
          >
            Remove
          </button>
        )}
      </div>

      {/* Emoji grid */}
      <div className="max-h-[200px] overflow-y-auto">
        {EMOJI_CATEGORIES.map((cat) => (
          <div key={cat.label} className="mb-2">
            <div className="text-[10px] text-fp-text-muted mb-0.5 uppercase tracking-wider">{cat.label}</div>
            <div className="grid grid-cols-8 gap-0.5">
              {cat.emojis.map((emoji, i) => (
                <button
                  key={i}
                  onClick={() => onSelect(emoji)}
                  className={`w-8 h-8 flex items-center justify-center rounded hover:bg-fp-accent/15 transition-colors text-base ${
                    emoji === currentIcon ? "bg-fp-accent/20 ring-1 ring-fp-accent" : ""
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
