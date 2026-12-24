/**
 * Page Break Plugin — TipTap Extension
 *
 * Runs the page break engine (spacer insertion + block splitting) inside a
 * ProseMirror Plugin's view.update() hook. This hook fires AFTER ProseMirror
 * has finished its DOM reconciliation, so our inline-style spacers are applied
 * to the final DOM nodes and persist until the next edit cycle.
 *
 * IMPORTANT: We suppress ProseMirror's DOMObserver while mutating styles,
 * otherwise the MutationObserver picks up our changes and triggers an
 * infinite update loop.
 */

import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

export const pageBreakKey = new PluginKey("pageBreak");

export interface PageBreakStorage {
  getContentHeight: () => number;
  getGapHeight: () => number;
  getIsDocMode: () => boolean;
  /**
   * Current fit-to-width render scale of the doc stage (≤ 1). offsetHeight-based
   * measurement is transform-immune, but coordsAtPos/getBoundingClientRect return
   * SCALED screen coords — so mid-block split geometry must convert unscaled page
   * lengths into scaled screen space by this factor.
   */
  getScale: () => number;
  onPagesChanged: (pages: number) => void;
  /** Re-entrancy guard */
  running: boolean;
  /** Current page count tracked by the engine */
  currentPages: number;
}

/** Suppress ProseMirror's internal MutationObserver to prevent infinite loops */
function suppressDOMObserver(view: EditorView, fn: () => void) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const obs = (view as any).domObserver;
  if (obs) {
    obs.stop();
    try {
      fn();
    } finally {
      obs.start();
    }
  } else {
    fn();
  }
}

/**
 * Repeats `step` (one split) until it reports no split, or until a pass
 * succeeds without changing `progressKey()` (so it can never loop forever).
 * `afterSplit` runs after each successful pass. Returns the pass count.
 */
export function runSplitPasses(
  step: () => boolean,
  progressKey: () => unknown,
  afterSplit: () => void,
): number {
  let passes = 0;
  for (;;) {
    const before = progressKey();
    if (!step()) break;
    passes++;
    afterSplit();
    if (progressKey() === before) break;
  }
  return passes;
}

// ── recalcPageBreaks ────────────────────────────────────────────────
/**
 * Measures top-level ProseMirror nodes and inserts margin-top spacers
 * to push content past page boundaries. Returns the page count.
 */
function recalcPageBreaks(
  dom: HTMLElement,
  contentHeight: number,
  gap: number,
): number {
  const children = Array.from(dom.children) as HTMLElement[];

  // Pass 1: clear old page-break margins
  for (const child of children) {
    if (child.dataset.pbMargin) {
      child.style.marginTop = "";
      delete child.dataset.pbMargin;
    }
  }

  // Force reflow so measurements reflect clean state
  void dom.offsetHeight;

  // Pass 2: measure nodes and insert spacers where content crosses a page.
  let usedOnPage = 0;
  let pages = 1;

  for (const child of children) {
    const cs = getComputedStyle(child);
    const mt = parseFloat(cs.marginTop) || 0;
    const mb = parseFloat(cs.marginBottom) || 0;
    const h = mt + child.offsetHeight + mb;

    if (usedOnPage > 0 && usedOnPage + h > contentHeight) {
      const remaining = contentHeight - usedOnPage;
      const spacer = remaining + gap;
      child.style.marginTop = `${mt + spacer}px`;
      child.dataset.pbMargin = String(spacer);
      usedOnPage = mt + child.offsetHeight + mb;
      pages++;
    } else {
      usedOnPage += h;
    }

    while (usedOnPage > contentHeight) {
      usedOnPage -= contentHeight;
      pages++;
    }
  }

  return pages;
}

// ── autoSplitOverflow ───────────────────────────────────────────────
/**
 * Detects blocks that overflow their page's content area and splits them
 * at the page boundary. Uses binary search with coordsAtPos.
 * Returns true if a split was performed.
 */
function autoSplitOverflow(
  view: EditorView,
  contentHeight: number,
  scale: number,
): boolean {
  const dom = view.dom;
  void dom.offsetHeight;

  const children = Array.from(dom.children) as HTMLElement[];
  let usedOnPage = 0;

  for (const child of children) {
    const spacer = child.dataset.pbMargin
      ? parseFloat(child.dataset.pbMargin)
      : 0;
    if (spacer > 0) usedOnPage = 0;

    const cs = getComputedStyle(child);
    const totalMt = parseFloat(cs.marginTop) || 0;
    const originalMt = totalMt - spacer;
    const mb = parseFloat(cs.marginBottom) || 0;
    const h = child.offsetHeight + originalMt + mb;

    usedOnPage += h;

    if (usedOnPage > contentHeight) {
      const prevUsed = usedOnPage - h;
      const availableOnPage = contentHeight - prevUsed;
      const fromBorderTop = Math.max(availableOnPage - originalMt, 0);

      if (fromBorderTop <= 4 || fromBorderTop >= child.offsetHeight - 4) {
        while (usedOnPage > contentHeight) usedOnPage -= contentHeight;
        continue;
      }

      const rect = child.getBoundingClientRect();
      // rect.top is a SCALED screen coord; fromBorderTop is an unscaled page
      // length — convert it into scaled screen space before adding.
      const boundaryY = rect.top + fromBorderTop * scale;

      let splitPos = -1;
      try {
        const domPos = view.posAtDOM(child, 0);
        const $pos = view.state.doc.resolve(domPos);
        const depth = $pos.depth;
        const nodeStart = $pos.start(depth);
        const nodeEnd = $pos.end(depth);

        if (nodeEnd - nodeStart <= 1) {
          while (usedOnPage > contentHeight) usedOnPage -= contentHeight;
          continue;
        }

        let lo = nodeStart;
        let hi = nodeEnd;

        while (lo < hi) {
          const mid = Math.floor((lo + hi) / 2);
          try {
            const coords = view.coordsAtPos(mid);
            if (coords.bottom <= boundaryY) {
              lo = mid + 1;
            } else {
              hi = mid;
            }
          } catch {
            lo = mid + 1;
          }
        }

        if (lo > nodeStart && lo < nodeEnd) {
          let lineStartPos = lo;
          try {
            const lineCoords = view.coordsAtPos(lo);
            for (let p = lo - 1; p >= nodeStart; p--) {
              const pc = view.coordsAtPos(p);
              if (pc.top < lineCoords.top) {
                lineStartPos = p + 1;
                break;
              }
              if (p === nodeStart) lineStartPos = nodeStart + 1;
            }
          } catch {
            lineStartPos = lo;
          }
          if (lineStartPos > nodeStart && lineStartPos < nodeEnd) {
            splitPos = lineStartPos;
          }
        }
      } catch {
        // position finding failed
      }

      if (splitPos < 0) {
        const posInfo = view.posAtCoords({
          left: rect.left + 1,
          top: boundaryY,
        });
        if (posInfo && posInfo.pos > 0) {
          splitPos = posInfo.pos;
        }
      }

      if (splitPos > 0) {
        try {
          const resolved = view.state.doc.resolve(splitPos);
          const start = resolved.start();
          const end = resolved.end();
          if (resolved.parent.isBlock && splitPos > start && splitPos < end) {
            const tr = view.state.tr;
            tr.split(splitPos);
            tr.setMeta("addToHistory", false);
            view.dispatch(tr);
            return true;
          }
        } catch {
          // split failed
        }
      }
    }

    while (usedOnPage > contentHeight) {
      usedOnPage -= contentHeight;
    }
  }

  return false;
}

// ── TipTap Extension ────────────────────────────────────────────────
export const PageBreakExtension = Extension.create<
  Record<string, never>,
  PageBreakStorage
>({
  name: "pageBreak",

  addStorage() {
    return {
      getContentHeight: () => 0,
      getGapHeight: () => 0,
      getIsDocMode: () => false,
      getScale: () => 1,
      onPagesChanged: () => {},
      running: false,
      currentPages: 1,
    };
  },

  addProseMirrorPlugins() {
    const storage = this.storage;

    return [
      new Plugin({
        key: pageBreakKey,
        view() {
          return {
            update(view: EditorView) {
              if (storage.running) return;
              if (!storage.getIsDocMode()) return;
              const contentHeight = storage.getContentHeight();
              if (contentHeight <= 0) return;
              const gap = storage.getGapHeight();
              const scale = storage.getScale();

              storage.running = true;

              // Suppress ProseMirror's DOMObserver while we mutate styles,
              // otherwise the MutationObserver creates an infinite update loop.
              suppressDOMObserver(view, () => {
                let pages = recalcPageBreaks(view.dom, contentHeight, gap);
                runSplitPasses(
                  () => autoSplitOverflow(view, contentHeight, scale),
                  () => view.state.doc,
                  () => {
                    pages = recalcPageBreaks(view.dom, contentHeight, gap);
                  },
                );

                storage.running = false;

                if (pages !== storage.currentPages) {
                  storage.currentPages = pages;
                  storage.onPagesChanged(pages);
                }
              });

              // Ensure running is false even if suppressDOMObserver threw
              storage.running = false;
            },
          };
        },
      }),
    ];
  },
});
