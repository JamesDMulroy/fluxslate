import { useMemo } from "react";
import type { Editor } from "@tiptap/react";

interface SuggestingPanelProps {
  editor: Editor | null;
  onClose: () => void;
}

interface FoundSuggestion {
  editId: string;
  editType: string;
  editAuthor: string;
  text: string;
  from: number;
  to: number;
}

function collectSuggestions(editor: Editor): FoundSuggestion[] {
  const suggestions: FoundSuggestion[] = [];
  const seen = new Set<string>();

  editor.state.doc.descendants((node, pos) => {
    if (!node.isText) return;
    const mark = node.marks.find((m) => m.type.name === "suggestedEditMark");
    if (!mark) return;

    const editId = mark.attrs.editId as string;
    if (seen.has(editId)) {
      // Merge text for same editId
      const existing = suggestions.find((s) => s.editId === editId);
      if (existing) {
        existing.text += node.text ?? "";
        existing.to = pos + node.nodeSize;
      }
      return;
    }
    seen.add(editId);
    suggestions.push({
      editId,
      editType: mark.attrs.editType as string,
      editAuthor: mark.attrs.editAuthor as string,
      text: node.text ?? "",
      from: pos,
      to: pos + node.nodeSize,
    });
  });

  return suggestions;
}

export function SuggestingPanel({ editor, onClose }: SuggestingPanelProps) {
  const suggestions = useMemo(() => {
    if (!editor) return [];
    return collectSuggestions(editor);
  }, [editor, editor?.state.doc]);

  const handleAccept = (editId: string) => {
    editor?.chain().focus().acceptSuggestedEdit(editId).run();
  };

  const handleReject = (editId: string) => {
    editor?.chain().focus().rejectSuggestedEdit(editId).run();
  };

  const handleAcceptAll = () => {
    for (const s of [...suggestions].reverse()) {
      editor?.chain().focus().acceptSuggestedEdit(s.editId).run();
    }
  };

  const handleRejectAll = () => {
    for (const s of [...suggestions].reverse()) {
      editor?.chain().focus().rejectSuggestedEdit(s.editId).run();
    }
  };

  const handleAcceptByAuthor = (author: string) => {
    for (const s of [...suggestions].reverse()) {
      if (s.editAuthor === author) {
        editor?.chain().focus().acceptSuggestedEdit(s.editId).run();
      }
    }
  };

  const authors = useMemo(() => {
    const set = new Set<string>();
    for (const s of suggestions) set.add(s.editAuthor);
    return [...set];
  }, [suggestions]);

  return (
    <div className="w-64 border-l border-fp-border bg-fp-bg-secondary flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-fp-border">
        <h3 className="text-xs font-semibold text-fp-text">Suggested Edits</h3>
        <div className="flex items-center gap-1">
          <span className="text-[10px] text-fp-text-secondary">{suggestions.length}</span>
          <button
            onClick={onClose}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-fp-surface text-fp-text-secondary hover:text-fp-text"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      </div>

      {/* Bulk actions */}
      {suggestions.length > 0 && (
        <div className="px-3 py-1.5 border-b border-fp-border space-y-1">
          <div className="flex gap-1">
            <button
              onClick={handleAcceptAll}
              className="flex-1 px-2 py-1 text-[10px] font-semibold bg-green-500/20 text-green-400 rounded hover:bg-green-500/30"
            >
              Accept All
            </button>
            <button
              onClick={handleRejectAll}
              className="flex-1 px-2 py-1 text-[10px] font-semibold bg-red-500/20 text-red-400 rounded hover:bg-red-500/30"
            >
              Reject All
            </button>
          </div>
          {authors.length > 1 && (
            <div className="flex flex-wrap gap-1">
              {authors.map((author) => (
                <button
                  key={author}
                  onClick={() => handleAcceptByAuthor(author)}
                  className="px-2 py-0.5 text-[10px] bg-fp-bg text-fp-text-secondary rounded hover:bg-green-500/20 hover:text-green-400 transition-colors"
                  title={`Accept all changes by ${author}`}
                >
                  Accept {author}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Suggestion list */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
        {suggestions.length === 0 ? (
          <p className="text-xs text-fp-text-secondary text-center py-6">
            No suggestions yet. Enable suggesting mode and edit text to create suggestions.
          </p>
        ) : (
          suggestions.map((s) => (
            <div
              key={s.editId}
              className="rounded border border-fp-border bg-fp-surface p-2"
            >
              <div className="flex items-center gap-1.5 mb-1">
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                    s.editType === "insert"
                      ? "bg-green-500/20 text-green-400"
                      : "bg-red-500/20 text-red-400"
                  }`}
                >
                  {s.editType === "insert" ? "INSERT" : "DELETE"}
                </span>
                <span className="text-[10px] text-fp-text-secondary">{s.editAuthor}</span>
              </div>
              <p
                className={`text-xs leading-relaxed break-words ${
                  s.editType === "delete" ? "line-through text-red-400/80" : "text-green-400/80"
                }`}
              >
                {s.text.length > 80 ? s.text.slice(0, 80) + "..." : s.text}
              </p>
              <div className="flex gap-1 mt-1.5">
                <button
                  onClick={() => handleAccept(s.editId)}
                  className="px-2 py-0.5 text-[10px] font-semibold bg-green-500/20 text-green-400 rounded hover:bg-green-500/30"
                >
                  Accept
                </button>
                <button
                  onClick={() => handleReject(s.editId)}
                  className="px-2 py-0.5 text-[10px] font-semibold bg-red-500/20 text-red-400 rounded hover:bg-red-500/30"
                >
                  Reject
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
