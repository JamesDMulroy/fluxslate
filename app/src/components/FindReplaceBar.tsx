import { useState, useEffect, useRef, useCallback } from "react";
import { X, ChevronDown, ChevronUp, ArrowRightLeft } from "../lib/icons";
import type { Editor } from "@tiptap/react";

interface FindReplaceBarProps {
  editor: Editor | null;
  onClose: () => void;
}

export function FindReplaceBar({ editor, onClose }: FindReplaceBarProps) {
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [showReplace, setShowReplace] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [matchCount, setMatchCount] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const getDocPositions = useCallback((): { from: number; to: number }[] => {
    if (!editor || !query) return [];
    const results: { from: number; to: number }[] = [];
    const doc = editor.state.doc;
    let searchQ = caseSensitive ? query : query.toLowerCase();

    doc.descendants((node, pos) => {
      if (!node.isText) return;
      const text = caseSensitive ? (node.text || "") : (node.text || "").toLowerCase();
      let start = 0;
      while (true) {
        const idx = text.indexOf(searchQ, start);
        if (idx === -1) break;
        const from = pos + idx;
        const to = from + query.length;
        if (wholeWord) {
          const before = idx > 0 ? text[idx - 1] : " ";
          const after = idx + searchQ.length < text.length ? text[idx + searchQ.length] : " ";
          if (/\w/.test(before) || /\w/.test(after)) {
            start = idx + 1;
            continue;
          }
        }
        results.push({ from, to });
        start = idx + 1;
      }
    });
    return results;
  }, [editor, query, caseSensitive, wholeWord]);

  const doSearch = useCallback(() => {
    if (!editor || !query) {
      setMatchCount(0);
      setCurrentIndex(0);
      return;
    }
    const positions = getDocPositions();
    setMatchCount(positions.length);
    if (positions.length > 0) {
      setCurrentIndex(1);
      const first = positions[0];
      editor.chain().focus().setTextSelection(first).run();
      // Scroll to selection
      const domEl = editor.view.domAtPos(first.from);
      if (domEl.node instanceof HTMLElement) {
        domEl.node.scrollIntoView({ block: "center", behavior: "smooth" });
      } else if (domEl.node.parentElement) {
        domEl.node.parentElement.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    } else {
      setCurrentIndex(0);
    }
  }, [editor, query, getDocPositions]);

  useEffect(() => {
    const timer = setTimeout(doSearch, 200);
    return () => clearTimeout(timer);
  }, [doSearch]);

  const goNext = () => {
    if (!editor || matchCount === 0) return;
    const positions = getDocPositions();
    const nextIdx = currentIndex >= positions.length ? 1 : currentIndex + 1;
    setCurrentIndex(nextIdx);
    const pos = positions[nextIdx - 1];
    if (pos) {
      editor.chain().focus().setTextSelection(pos).run();
      const domEl = editor.view.domAtPos(pos.from);
      const el = domEl.node instanceof HTMLElement ? domEl.node : domEl.node.parentElement;
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  };

  const goPrev = () => {
    if (!editor || matchCount === 0) return;
    const positions = getDocPositions();
    const prevIdx = currentIndex <= 1 ? positions.length : currentIndex - 1;
    setCurrentIndex(prevIdx);
    const pos = positions[prevIdx - 1];
    if (pos) {
      editor.chain().focus().setTextSelection(pos).run();
      const domEl = editor.view.domAtPos(pos.from);
      const el = domEl.node instanceof HTMLElement ? domEl.node : domEl.node.parentElement;
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  };

  const replaceOne = () => {
    if (!editor || matchCount === 0) return;
    const positions = getDocPositions();
    const pos = positions[Math.max(0, currentIndex - 1)];
    if (!pos) return;
    editor.chain().focus().setTextSelection(pos).deleteSelection().insertContent(replacement).run();
    // Re-search after replacement
    setTimeout(doSearch, 50);
  };

  const replaceAll = () => {
    if (!editor || matchCount === 0) return;
    // Replace from end to start to preserve positions
    const positions = getDocPositions().reverse();
    editor.chain().focus();
    for (const pos of positions) {
      editor.chain().setTextSelection(pos).deleteSelection().insertContent(replacement).run();
    }
    setTimeout(doSearch, 50);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      onClose();
    } else if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      goNext();
    } else if (e.key === "Enter" && e.shiftKey) {
      e.preventDefault();
      goPrev();
    }
  };

  // Warm "writing tool" styling on the espresso/parchment tokens — a designed
  // find bar rather than the undefined-token browser widget it replaced.
  const inputClass =
    "w-full px-3 py-1.5 text-[13px] rounded-lg bg-fp-bg-tertiary border border-fp-border text-fp-text placeholder:text-fp-text-muted outline-none transition-colors focus:border-fp-accent focus:bg-fp-bg";
  const btnClass =
    "p-1.5 rounded-lg text-fp-text-muted hover:bg-fp-surface hover:text-fp-text active:scale-95 transition-all";
  const toggleClass = (active: boolean) =>
    `px-2 py-1 text-[11px] rounded-lg border transition-colors ${
      active
        ? "border-fp-accent text-fp-accent-hover bg-fp-accent-soft"
        : "border-fp-border text-fp-text-muted hover:text-fp-text hover:border-fp-accent/50"
    }`;

  // Match summary reads as prose ("3 of 12", "No matches") — a writer's tool, not a
  // terminal readout. The e2e asserts on the "{n} of {m}" form.
  const counter = matchCount > 0 ? `${currentIndex} of ${matchCount}` : query ? "No matches" : "";

  return (
    <div
      className="flex flex-col gap-2.5 px-4 py-3 bg-fp-bg-secondary border-b border-fp-border"
      onKeyDown={handleKeyDown}
    >
      <div className="flex items-center gap-2.5">
        <button onClick={() => setShowReplace(!showReplace)} className={btnClass} title="Toggle replace">
          <ArrowRightLeft size={13} />
        </button>
        <div className="flex-1 relative">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find..."
            className={inputClass}
          />
        </div>
        <span
          className={`min-w-[72px] text-center text-[11px] tabular-nums ${
            query && matchCount === 0 ? "text-fp-text-muted/70 italic" : "text-fp-text-secondary"
          }`}
        >
          {counter}
        </span>
        <button onClick={setCaseSensitive.bind(null, !caseSensitive)} className={toggleClass(caseSensitive)} title="Case sensitive">Aa</button>
        <button onClick={setWholeWord.bind(null, !wholeWord)} className={toggleClass(wholeWord)} title="Whole word">W</button>
        <div className="mx-0.5 h-5 w-px bg-fp-border" aria-hidden />
        <button onClick={goPrev} className={btnClass} title="Previous (Shift+Enter)"><ChevronUp size={15} /></button>
        <button onClick={goNext} className={btnClass} title="Next (Enter)"><ChevronDown size={15} /></button>
        <button onClick={onClose} className={btnClass} title="Close (Esc)"><X size={15} /></button>
      </div>

      {showReplace && (
        <div className="flex items-center gap-2.5 pl-[42px]">
          <div className="flex-1">
            <input
              type="text"
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              placeholder="Replace..."
              className={inputClass}
            />
          </div>
          <button
            onClick={replaceOne}
            className="px-3 py-1.5 text-[11px] rounded-lg border border-fp-border text-fp-text-secondary hover:bg-fp-surface hover:text-fp-text hover:border-fp-accent/50 active:scale-95 transition-all"
          >
            Replace
          </button>
          <button
            onClick={replaceAll}
            className="px-3 py-1.5 text-[11px] rounded-lg border border-fp-accent text-fp-accent-hover bg-fp-accent-soft hover:bg-fp-accent-strong active:scale-95 transition-all"
          >
            All
          </button>
        </div>
      )}
    </div>
  );
}
