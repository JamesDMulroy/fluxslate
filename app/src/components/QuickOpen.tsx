import { useEffect, useMemo, useRef, useState } from "react";
import type { WorkspaceTreeNode } from "../store/workspaceSlice";

interface QuickOpenProps {
  onClose: () => void;
  onOpen: (path: string) => void;
  query: string;
  rootPath: string | null;
  setQuery: (query: string) => void;
  tree: WorkspaceTreeNode[];
}

interface SearchResult {
  path: string;
  score: number;
}

const flattenFiles = (nodes: WorkspaceTreeNode[]): WorkspaceTreeNode[] =>
  nodes.flatMap((node) => (node.isDirectory ? flattenFiles(node.children ?? []) : [node]));

const fuzzyScore = (candidate: string, query: string): number => {
  if (!query) return 0;
  let score = 0;
  let index = 0;
  const lowerCandidate = candidate.toLowerCase();
  const lowerQuery = query.toLowerCase();

  for (const char of lowerQuery) {
    const found = lowerCandidate.indexOf(char, index);
    if (found === -1) return -1;
    score += found === index ? 4 : 1;
    index = found + 1;
  }

  return score - (candidate.length - query.length) * 0.05;
};

export function QuickOpen({ onClose, onOpen, query, rootPath, setQuery, tree }: QuickOpenProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const results = useMemo(() => {
    const files = flattenFiles(tree);
    if (!query.trim()) {
      return files.slice(0, 12).map((node) => ({ path: node.path, score: 0 }));
    }

    return files
      .map((node) => {
        const display = rootPath ? node.path.replace(`${rootPath}/`, "") : node.path;
        return {
          path: node.path,
          score: fuzzyScore(display, query),
        };
      })
      .filter((item) => item.score >= 0)
      .sort((left, right) => right.score - left.score)
      .slice(0, 14);
  }, [query, rootPath, tree]);

  // Keep the highlighted row in range as results change, and scroll it into view.
  useEffect(() => {
    setSelected((current) => (results.length === 0 ? 0 : Math.min(current, results.length - 1)));
  }, [results]);

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>('[data-qo-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [selected, results]);

  const openAt = (list: SearchResult[], index: number) => {
    const target = list[index];
    if (!target) return;
    onOpen(target.path);
    onClose();
  };

  const relativeOf = (path: string) => (rootPath ? path.replace(`${rootPath}/`, "") : path);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-fp-bg/70 px-4 pt-24 backdrop-blur-sm"
      onMouseDown={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-fp-border bg-fp-surface shadow-[0_28px_80px_-24px_rgba(0,0,0,0.7)]"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-fp-border bg-fp-bg-secondary/60 px-5 py-4">
          <span aria-hidden className="select-none text-sm text-fp-accent">⌕</span>
          <input
            ref={inputRef}
            className="w-full bg-transparent text-lg text-fp-text outline-none placeholder:text-fp-text-muted"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                onClose();
              } else if (event.key === "Enter") {
                event.preventDefault();
                openAt(results, selected);
              } else if (event.key === "ArrowDown") {
                event.preventDefault();
                setSelected((current) => (results.length ? (current + 1) % results.length : 0));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setSelected((current) => (results.length ? (current - 1 + results.length) % results.length : 0));
              }
            }}
            placeholder="Search by file name or path…"
            value={query}
          />
          <span className="hidden text-[10px] uppercase tracking-[0.28em] text-fp-text-muted sm:block">
            Quick open
          </span>
        </div>
        <div ref={listRef} className="max-h-[58vh] overflow-auto p-2">
          {results.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-fp-text-muted">No matching files.</div>
          ) : null}
          {results.map((result, index) => {
            const relative = relativeOf(result.path);
            const name = relative.split("/").pop() ?? relative;
            const dir = relative.slice(0, relative.length - name.length).replace(/\/$/, "");
            const isSelected = index === selected;
            return (
              <button
                key={result.path}
                data-qo-selected={isSelected}
                className={`flex w-full items-baseline gap-3 rounded-lg px-4 py-2.5 text-left transition-colors ${
                  isSelected
                    ? "bg-fp-accent-soft ring-1 ring-inset ring-fp-accent/50"
                    : "hover:bg-fp-bg-secondary/70"
                }`}
                onMouseMove={() => setSelected(index)}
                onClick={() => {
                  onOpen(result.path);
                  onClose();
                }}
              >
                <span
                  className={`truncate text-sm font-medium ${
                    isSelected ? "text-fp-accent-hover" : "text-fp-text"
                  }`}
                >
                  {name}
                </span>
                {dir ? (
                  <span
                    className={`ml-auto min-w-0 shrink truncate text-xs ${
                      isSelected ? "text-fp-text-secondary" : "text-fp-text-muted"
                    }`}
                  >
                    {dir}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between border-t border-fp-border bg-fp-bg-secondary/40 px-5 py-2 text-[11px] text-fp-text-muted">
          <span>
            <span className="text-fp-text-secondary">↑↓</span> navigate ·{" "}
            <span className="text-fp-text-secondary">↵</span> open
          </span>
          <span>
            <span className="text-fp-text-secondary">esc</span> close
          </span>
        </div>
      </div>
    </div>
  );
}
