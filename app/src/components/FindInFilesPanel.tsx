import { useEffect, useMemo, useRef, useState } from "react";
import type { WorkspaceTreeNode } from "../store/workspaceSlice";
import { readTextFileCapped } from "../lib/fs-bridge";
import {
  type CorpusFile,
  isProbablyBinary,
  looksBinaryPath,
  MAX_SEARCH_BYTES,
  searchInFiles,
  totalMatches,
} from "../lib/fileSearch";
import { FileSearch } from "../lib/icons";

export interface OpenTabContent {
  path: string;
  content: string;
}

interface FindInFilesPanelProps {
  onClose: () => void;
  rootPath: string | null;
  tree: WorkspaceTreeNode[];
  /** Live (possibly unsaved) content of open tabs — overrides disk for those paths. */
  openTabs: OpenTabContent[];
  /** Open the file and jump to the Nth match (0-based) with the given options. */
  onOpenResult: (
    path: string,
    query: string,
    matchIndex: number,
    opts: { caseSensitive: boolean; wholeWord: boolean },
  ) => void;
}

const flattenFilePaths = (nodes: WorkspaceTreeNode[]): string[] =>
  nodes.flatMap((node) => (node.isDirectory ? flattenFilePaths(node.children ?? []) : [node.path]));

/**
 * Cross-file / cross-tab search overlay — a QuickOpen-styled panel in the frozen
 * FluxSlate identity (parchment/espresso --fp-* tokens, bespoke inline SVG icon).
 * Searches the live content of every open tab plus every readable file in the
 * registered workspace tree (through the confined fs bridge; binaries and
 * oversize files are skipped). Results group by file with line + snippet;
 * clicking one opens that file and jumps to the match.
 */
export function FindInFilesPanel({ onClose, rootPath, tree, openTabs, onOpenResult }: FindInFilesPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const [query, setQuery] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [corpus, setCorpus] = useState<CorpusFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Build the searchable corpus once when the panel opens: open-tab buffers win
  // over disk for their paths; everything else is read through the confined fs
  // bridge. Binary/oversize files are skipped. Reads are best-effort — a failed
  // read (e.g. a race with a delete) simply drops that file from the corpus.
  useEffect(() => {
    let cancelled = false;
    const openMap = new Map(openTabs.map((t) => [t.path, t.content]));
    const paths = flattenFilePaths(tree);

    (async () => {
      const files: CorpusFile[] = [];
      for (const path of paths) {
        if (openMap.has(path)) {
          const content = openMap.get(path)!;
          if (content.length <= MAX_SEARCH_BYTES && !isProbablyBinary(content)) {
            files.push({ path, content });
          }
          continue;
        }
        if (looksBinaryPath(path)) continue;
        try {
          // Size-gated read: the backend stats the file first and returns null for
          // anything over MAX_SEARCH_BYTES, so an oversized log/csv/dump is skipped
          // WITHOUT being loaded into memory (the length check below is a defensive
          // backstop for the open-tab path / char-vs-byte edge, not the gate).
          const content = await readTextFileCapped(path, MAX_SEARCH_BYTES);
          if (content !== null && content.length <= MAX_SEARCH_BYTES && !isProbablyBinary(content)) {
            files.push({ path, content });
          }
        } catch {
          /* unreadable / vanished — skip */
        }
      }
      // Include any open tab whose path is not in the tree (e.g. freshly created).
      for (const [path, content] of openMap) {
        if (!files.some((f) => f.path === path) && content.length <= MAX_SEARCH_BYTES && !isProbablyBinary(content)) {
          files.push({ path, content });
        }
      }
      if (!cancelled) {
        setCorpus(files);
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // Snapshot the corpus at open time; not re-run as tabs mutate underneath.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const results = useMemo(
    () => searchInFiles(corpus, query, { caseSensitive, wholeWord }),
    [corpus, query, caseSensitive, wholeWord],
  );

  // Flat navigable list across every match in every file (for keyboard nav).
  const flat = useMemo(
    () => results.flatMap((r) => r.matches.map((m) => ({ path: r.path, match: m }))),
    [results],
  );

  useEffect(() => {
    setSelected((current) => (flat.length === 0 ? 0 : Math.min(current, flat.length - 1)));
  }, [flat]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>('[data-fif-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [selected, flat]);

  const relativeOf = (path: string) => (rootPath ? path.replace(`${rootPath}/`, "") : path);

  const openFlat = (index: number) => {
    const target = flat[index];
    if (!target) return;
    onOpenResult(target.path, query, target.match.index, { caseSensitive, wholeWord });
    onClose();
  };

  const total = totalMatches(results);
  const summary = loading
    ? "Indexing workspace…"
    : query
      ? total > 0
        ? `${total} ${total === 1 ? "match" : "matches"} in ${results.length} ${results.length === 1 ? "file" : "files"}`
        : "No matches"
      : "Type to search every tab and workspace file";

  const toggleClass = (active: boolean) =>
    `px-2 py-1 text-[11px] rounded-lg border transition-colors ${
      active
        ? "border-fp-accent text-fp-accent-hover bg-fp-accent-soft"
        : "border-fp-border text-fp-text-muted hover:text-fp-text hover:border-fp-accent/50"
    }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-fp-bg/70 px-4 pt-24 backdrop-blur-sm"
      onMouseDown={onClose}
      data-testid="find-in-files"
    >
      <div
        className="flex max-h-[70vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-fp-border bg-fp-surface shadow-[0_28px_80px_-24px_rgba(0,0,0,0.7)]"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-fp-border bg-fp-bg-secondary/60 px-5 py-4">
          <span aria-hidden className="text-fp-accent">
            <FileSearch size={18} />
          </span>
          <input
            ref={inputRef}
            data-testid="find-in-files-input"
            className="w-full bg-transparent text-lg text-fp-text outline-none placeholder:text-fp-text-muted"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                onClose();
              } else if (event.key === "Enter") {
                event.preventDefault();
                openFlat(selected);
              } else if (event.key === "ArrowDown") {
                event.preventDefault();
                setSelected((c) => (flat.length ? (c + 1) % flat.length : 0));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setSelected((c) => (flat.length ? (c - 1 + flat.length) % flat.length : 0));
              }
            }}
            placeholder="Find in all files…"
            value={query}
            aria-label="Find in files"
          />
          <button
            data-testid="find-in-files-case"
            onClick={() => setCaseSensitive((v) => !v)}
            className={toggleClass(caseSensitive)}
            aria-pressed={caseSensitive}
            title="Case sensitive"
          >
            Aa
          </button>
          <button
            data-testid="find-in-files-word"
            onClick={() => setWholeWord((v) => !v)}
            className={toggleClass(wholeWord)}
            aria-pressed={wholeWord}
            title="Whole word"
          >
            W
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-fp-border bg-fp-bg-secondary/30 px-5 py-2 text-[11px] text-fp-text-muted">
          <span data-testid="find-in-files-summary">{summary}</span>
          <span className="hidden sm:block">
            <span className="text-fp-text-secondary">↑↓</span> navigate · <span className="text-fp-text-secondary">↵</span> open ·{" "}
            <span className="text-fp-text-secondary">esc</span> close
          </span>
        </div>

        <div ref={listRef} className="min-h-0 flex-1 overflow-auto p-2">
          {!loading && query && flat.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-fp-text-muted">No matches in the workspace.</div>
          ) : null}
          {results.map((result) => {
            const relative = relativeOf(result.path);
            return (
              <div key={result.path} className="mb-1">
                <div className="flex items-baseline gap-2 px-3 py-1.5 text-[12px]">
                  <span className="truncate font-medium text-fp-text-secondary" title={relative}>
                    {relative}
                  </span>
                  <span className="ml-auto shrink-0 text-[10px] text-fp-text-muted">
                    {result.matches.length}
                  </span>
                </div>
                {result.matches.map((m) => {
                  const flatIndex = flat.findIndex((f) => f.path === result.path && f.match.index === m.index);
                  const isSelected = flatIndex === selected;
                  const raw = m.lineText;
                  const lead = raw.length - raw.trimStart().length;
                  const display = raw.trimStart();
                  const hlStart = Math.max(0, m.column - 1 - lead);
                  const hlEnd = hlStart + (m.end - m.start);
                  return (
                    <button
                      key={`${result.path}:${m.index}`}
                      data-testid="find-in-files-result"
                      data-fif-path={result.path}
                      data-fif-line={m.line}
                      data-fif-selected={isSelected}
                      className={`flex w-full items-baseline gap-3 rounded-lg px-3 py-1.5 text-left transition-colors ${
                        isSelected ? "bg-fp-accent-soft ring-1 ring-inset ring-fp-accent/50" : "hover:bg-fp-bg-secondary/70"
                      }`}
                      onMouseMove={() => flatIndex >= 0 && setSelected(flatIndex)}
                      onClick={() => {
                        onOpenResult(result.path, query, m.index, { caseSensitive, wholeWord });
                        onClose();
                      }}
                    >
                      <span className="w-10 shrink-0 text-right text-[11px] tabular-nums text-fp-text-secondary">
                        {m.line}:{m.column}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-fp-text">
                        {display.slice(0, hlStart)}
                        {/* Base accent, not the lifted hover accent: --fp-accent-hover is
                            tuned for dark surfaces and only reaches 3.8:1 against the light
                            theme's --fp-bg. The base pair clears AA in both themes
                            (dark 6.1:1, light 5.1:1) — see globals.css:156. */}
                        <mark className="rounded-sm bg-fp-accent px-0.5 text-fp-bg">
                          {display.slice(hlStart, hlEnd)}
                        </mark>
                        {display.slice(hlEnd)}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
