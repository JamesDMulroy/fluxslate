import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppStore } from "../store/appStore";
import { clipWebPage } from "../lib/webClipper";
import type { ClippedWebDocument } from "../lib/webClipper";

interface WebClipperPanelProps {
  onClose?: () => void;
}

export function WebClipperPanel({ onClose }: WebClipperPanelProps) {
  const newTab = useAppStore((s) => s.newTab);
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ClippedWebDocument | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleClip = useCallback(async () => {
    const nextUrl = url.trim();
    if (!nextUrl) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const clipped = await clipWebPage(nextUrl);
      setResult(clipped);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [url]);

  const handleImport = useCallback(() => {
    if (!result) return;

    newTab();
    setTimeout(() => {
      const store = useAppStore.getState();
      const tabId = store.activeTabId;
      if (!tabId) return;

      store.renameTab(tabId, result.metadata.title);
      store.updateContent(tabId, JSON.stringify(result.content));
      store.updateDocSettings(tabId, {
        tags: [result.metadata.siteName, "web-clip"].filter((value): value is string => Boolean(value)),
      });
    }, 50);

    onClose?.();
  }, [newTab, onClose, result]);

  const blockSummary = useMemo(() => {
    if (!result) return null;
    const counts = {
      headings: 0,
      paragraphs: 0,
      lists: 0,
      images: 0,
      tables: 0,
      codeBlocks: 0,
    };

    for (const block of result.content.content) {
      switch (block.type) {
        case "heading":
          counts.headings++;
          break;
        case "paragraph":
          counts.paragraphs++;
          break;
        case "bulletList":
        case "orderedList":
          counts.lists++;
          break;
        case "image":
          counts.images++;
          break;
        case "table":
          counts.tables++;
          break;
        case "codeBlock":
          counts.codeBlocks++;
          break;
      }
    }

    return counts;
  }, [result]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <input
          ref={inputRef}
          type="url"
          placeholder="https://example.com/article"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !loading) {
              e.preventDefault();
              handleClip();
            }
          }}
          disabled={loading}
          className="flex-1 px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-600 text-zinc-100 text-sm placeholder-zinc-500 focus:outline-none focus:border-zinc-400 disabled:opacity-50"
        />
        <button
          onClick={handleClip}
          disabled={loading || !url.trim()}
          className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-default transition-colors"
        >
          {loading ? "Clipping..." : "Clip"}
        </button>
      </div>

      {error && (
        <div className="px-3 py-2 rounded-lg bg-red-900/40 border border-red-700/60 text-red-300 text-sm">
          {error}
        </div>
      )}

      {result && (
        <div className="flex flex-col gap-3">
          <div className="rounded-lg bg-zinc-900 border border-zinc-700 p-4 flex flex-col gap-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-zinc-100 truncate">{result.metadata.title}</h3>
                <p className="text-[11px] text-zinc-400 truncate">{result.metadata.sourceUrl}</p>
              </div>
              <span className="text-[10px] text-zinc-500 whitespace-nowrap">
                {result.content.content.length} block{result.content.content.length !== 1 ? "s" : ""}
              </span>
            </div>

            <div className="flex flex-wrap gap-2 text-[10px] text-zinc-400">
              {result.metadata.author && <span>Author: {result.metadata.author}</span>}
              {result.metadata.date && <span>Date: {result.metadata.date}</span>}
              {result.metadata.siteName && <span>Site: {result.metadata.siteName}</span>}
            </div>

            {blockSummary && (
              <div className="flex flex-wrap gap-2 text-[10px] text-zinc-500">
                <span>H: {blockSummary.headings}</span>
                <span>P: {blockSummary.paragraphs}</span>
                <span>L: {blockSummary.lists}</span>
                <span>Img: {blockSummary.images}</span>
                <span>Tbl: {blockSummary.tables}</span>
                <span>Code: {blockSummary.codeBlocks}</span>
              </div>
            )}
          </div>

          <div className="max-h-[280px] overflow-y-auto rounded-lg bg-zinc-900 border border-zinc-700 p-4">
            <pre className="text-xs text-zinc-300 whitespace-pre-wrap font-mono leading-relaxed">
              {result.previewText || "No preview text extracted."}
            </pre>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[10px] text-zinc-500">
              Imports as a rich FluxSlate note with headings, lists, images, tables, and code blocks preserved.
            </span>
            <button
              onClick={handleImport}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-500 transition-colors"
            >
              Import
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
