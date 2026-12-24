import { useEffect, useMemo, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { Upload, Search, BookOpen, Library, X, Plus } from "../lib/icons";
import {
  getCitations,
  importBibTeX,
  type Citation,
  getAvailableStyles,
} from "../lib/citationManager";

interface BibliographyDialogProps {
  editor: Editor | null;
  onClose: () => void;
}

export default function BibliographyDialog({ editor, onClose }: BibliographyDialogProps) {
  const [bibtex, setBibtex] = useState("");
  const [importing, setImporting] = useState(false);
  const [query, setQuery] = useState("");
  const [style, setStyle] = useState(getAvailableStyles()[0]?.id ?? "apa7");
  const [refreshKey, setRefreshKey] = useState(0);
  const [showImporter, setShowImporter] = useState(false);
  const importRef = useRef<HTMLTextAreaElement>(null);

  // Pull the library on demand so we always see latest after imports
  const library = useMemo(() => getCitations(), [refreshKey]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const filtered = useMemo(() => {
    if (!query.trim()) return library;
    const q = query.toLowerCase();
    return library.filter((c) =>
      c.title.toLowerCase().includes(q) ||
      c.citeKey.toLowerCase().includes(q) ||
      c.authors.some(a => `${a.firstName} ${a.lastName}`.toLowerCase().includes(q)) ||
      (c.journal ?? "").toLowerCase().includes(q),
    );
  }, [query, library]);

  const doImport = async () => {
    if (!bibtex.trim()) return;
    setImporting(true);
    try {
      importBibTeX(bibtex);
      // Clear input and refresh list
      setBibtex("");
      setRefreshKey((k) => k + 1);
      setShowImporter(false);
      // small focus UX
      setTimeout(() => importRef.current?.focus(), 0);
    } finally {
      setImporting(false);
    }
  };

  const insertInline = (c: Citation) => {
    if (!editor) return;
    const author = c.authors.length === 0
      ? "Unknown"
      : c.authors.length === 1
        ? c.authors[0].lastName
        : `${c.authors[0].lastName} et al.`;
    const year = String(c.year || new Date().getFullYear());
    const source = c.journal || c.publisher || "";
    (editor.commands as any).insertCitation({
      citeKey: c.citeKey,
      author,
      year,
      title: c.title,
      source,
    });
  };

  const insertBibliographyBlock = () => {
    if (!editor) return;
    (editor.commands as any).insertBibliography();
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-[60] backdrop-blur-sm" onClick={onClose} />
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[61] w-[720px] max-w-[95vw] bg-fp-bg-secondary border border-fp-border rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-fp-border bg-fp-bg">
          <div className="flex items-center gap-2">
            <Library size={16} className="text-fp-accent" />
            <h3 className="text-sm font-semibold text-fp-text">Bibliography</h3>
            <span className="text-[10px] text-fp-text-secondary ml-2">{library.length} items</span>
          </div>
          <button onClick={onClose} className="text-fp-text-muted hover:text-fp-text transition-colors">
            <X size={16} />
          </button>
        </div>

        <div className="flex" style={{ minHeight: 360 }}>
          {/* Left: Library */}
          <div className="flex-1 p-4 border-r border-fp-border">
            <div className="flex items-center gap-2 mb-3">
              <div className="relative flex-1">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search title, author, journal, or key…"
                  className="w-full bg-fp-bg border border-fp-border rounded pl-7 pr-2 py-1.5 text-xs text-fp-text focus:outline-none focus:ring-1 focus:ring-fp-accent"
                />
                <Search size={14} className="absolute left-2 top-2.5 text-fp-text-muted" />
              </div>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value as any)}
                className="px-2 py-1.5 text-xs bg-fp-bg border border-fp-border rounded text-fp-text"
                title="Citation style (for preview)"
              >
                {getAvailableStyles().map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <button
                onClick={() => setShowImporter((v) => !v)}
                className="px-2 py-1.5 text-xs rounded bg-fp-accent text-white hover:bg-fp-accent-hover flex items-center gap-1"
                title="Import BibTeX"
              >
                <Upload size={14} /> Import
              </button>
            </div>

            {/* Library list */}
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {filtered.length === 0 ? (
                <div className="text-[11px] text-fp-text-secondary px-1 py-8 text-center">
                  No matching entries. Import BibTeX or adjust your search.
                </div>
              ) : (
                filtered.map((c) => (
                  <div key={c.id} className="border border-fp-border rounded p-2">
                    <div className="text-xs font-medium text-fp-text mb-0.5 truncate">
                      {c.title}
                    </div>
                    <div className="text-[10px] text-fp-text-secondary mb-1 truncate">
                      {c.authors.map(a => `${a.lastName}, ${a.firstName}`).join(', ')} ({c.year})
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => insertInline(c)}
                        className="px-2 py-1 text-[11px] rounded bg-fp-accent/20 text-fp-accent hover:bg-fp-accent/30"
                        title="Insert inline citation"
                      >
                        Insert
                      </button>
                      <span className="text-[10px] text-fp-text-muted ml-auto">{c.citeKey}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right: Importer + actions */}
          <div className="w-[300px] p-4">
            <div className="flex items-center gap-2 mb-2">
              <BookOpen size={14} className="text-fp-text-muted" />
              <div className="text-[11px] font-semibold text-fp-text">Tools</div>
            </div>
            {!showImporter ? (
              <div className="text-[11px] text-fp-text-secondary">
                <p className="mb-2">Use Import to add BibTeX entries to your bibliography. Select an entry and click Insert to add an inline citation at the cursor. Add a bibliography block to list references.</p>
                <div className="mt-3 flex flex-col gap-2">
                  <button
                    onClick={() => setShowImporter(true)}
                    className="px-3 py-2 text-xs rounded border border-fp-border hover:bg-fp-surface text-fp-text flex items-center gap-2"
                  >
                    <Upload size={14} /> Import BibTeX
                  </button>
                  <button
                    onClick={insertBibliographyBlock}
                    className="px-3 py-2 text-xs rounded bg-fp-accent text-white hover:bg-fp-accent-hover flex items-center gap-2"
                  >
                    <Library size={14} /> Insert Bibliography Block
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] text-fp-text font-medium">Paste BibTeX</label>
                  <button
                    onClick={() => setShowImporter(false)}
                    className="text-[11px] text-fp-text-muted hover:text-fp-text"
                  >
                    Close
                  </button>
                </div>
                <textarea
                  ref={importRef}
                  value={bibtex}
                  onChange={(e) => setBibtex(e.target.value)}
                  placeholder={`@article{smith2024,\n  title={Great Paper},\n  author={Smith, Alice and Doe, Bob},\n  year={2024},\n  journal={Journal of Examples}\n}`}
                  className="w-full h-[220px] bg-fp-bg border border-fp-border rounded p-2 text-xs text-fp-text font-mono resize-none"
                />
                <button
                  disabled={importing || !bibtex.trim()}
                  onClick={doImport}
                  className={`mt-2 w-full px-3 py-2 text-xs rounded flex items-center justify-center gap-2 ${
                    importing ? "bg-fp-accent/40 text-white cursor-wait" : "bg-fp-accent text-white hover:bg-fp-accent-hover"
                  }`}
                >
                  <Plus size={14} /> {importing ? "Importing…" : "Import Entries"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
