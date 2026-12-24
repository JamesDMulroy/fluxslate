/**
 * WikiLinkPreview -- Floating hover tooltip for [[wikilinks]].
 *
 * Usage:
 * Wrap the area containing decorated wiki links with this component.
 * It listens for mouseover on elements with [data-wiki-link] and shows
 * a floating tooltip with the first 200 characters of the linked page.
 *
 * Pass `resolveTitle` to look up page content by title.
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";

interface WikiLinkPreviewProps {
  /** Container element to watch for wiki link hovers */
  containerRef: React.RefObject<HTMLElement | null>;
  /** Resolve a page title to its plain-text content (first 200 chars shown) */
  resolveTitle: (title: string) => string | null;
}

interface TooltipState {
  title: string;
  content: string;
  x: number;
  y: number;
}

const PREVIEW_LENGTH = 200;

export function WikiLinkPreview({ containerRef, resolveTitle }: WikiLinkPreviewProps) {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showTooltip = useCallback(
    (title: string, x: number, y: number) => {
      const rawContent = resolveTitle(title);
      if (rawContent === null) {
        setTooltip({ title, content: "(page not found)", x, y });
        return;
      }
      // Strip any TipTap JSON by detecting it
      let plain = rawContent;
      if (plain.trimStart().startsWith("{")) {
        try {
          const json = JSON.parse(plain);
          plain = extractText(json);
        } catch {
          plain = plain.replace(/<[^>]*>/g, " ");
        }
      }
      const preview = plain.replace(/\s+/g, " ").trim().slice(0, PREVIEW_LENGTH);
      setTooltip({
        title,
        content: preview + (plain.length > PREVIEW_LENGTH ? "…" : ""),
        x,
        y,
      });
    },
    [resolveTitle]
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const linkEl = target.closest("[data-wiki-link]") as HTMLElement | null;
      if (!linkEl) return;

      const title = linkEl.dataset.wikiLink;
      if (!title) return;

      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      if (showTimerRef.current) clearTimeout(showTimerRef.current);

      const rect = linkEl.getBoundingClientRect();
      showTimerRef.current = setTimeout(() => {
        showTooltip(title, rect.left + rect.width / 2, rect.bottom + 6);
      }, 300);
    };

    const handleMouseOut = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest("[data-wiki-link]")) return;

      if (showTimerRef.current) clearTimeout(showTimerRef.current);
      hideTimerRef.current = setTimeout(() => setTooltip(null), 200);
    };

    container.addEventListener("mouseover", handleMouseOver);
    container.addEventListener("mouseout", handleMouseOut);

    return () => {
      container.removeEventListener("mouseover", handleMouseOver);
      container.removeEventListener("mouseout", handleMouseOut);
      if (showTimerRef.current) clearTimeout(showTimerRef.current);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [containerRef, showTooltip]);

  if (!tooltip) return null;

  // Clamp to viewport
  const W = 280;
  const left = Math.min(Math.max(8, tooltip.x - W / 2), window.innerWidth - W - 8);
  const top = tooltip.y;

  return createPortal(
    <div
      style={{
        position: "fixed",
        left,
        top,
        width: W,
        zIndex: 9999,
        background: "var(--fp-bg-secondary, #1a1a1a)",
        border: "1px solid var(--fp-border, #2e2e2e)",
        borderRadius: 10,
        boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
        padding: "10px 12px",
        pointerEvents: "none",
        animation: "fadeInScale 0.12s ease-out",
      }}
      onMouseEnter={() => { if (hideTimerRef.current) clearTimeout(hideTimerRef.current); }}
      onMouseLeave={() => { hideTimerRef.current = setTimeout(() => setTooltip(null), 150); }}
    >
      <div
        style={{
          fontSize: 12,
          fontWeight: 600,
          color: "var(--fp-accent, #7c6ef2)",
          marginBottom: 5,
          display: "flex",
          alignItems: "center",
          gap: 4,
        }}
      >
        <span>[[</span>
        <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{tooltip.title}</span>
        <span>]]</span>
      </div>
      <div
        style={{
          fontSize: 11,
          lineHeight: 1.5,
          color: "var(--fp-text-secondary, #bbb)",
        }}
      >
        {tooltip.content || <em style={{ color: "var(--fp-text-muted, #888)" }}>Empty page</em>}
      </div>
    </div>,
    document.body
  );
}

/** Extract plain text from TipTap JSON node tree */
function extractText(node: { text?: string; content?: unknown[] }): string {
  if (node.text) return node.text;
  if (node.content) {
    return (node.content as { text?: string; content?: unknown[] }[])
      .map(extractText)
      .join(" ");
  }
  return "";
}
