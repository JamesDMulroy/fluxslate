import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";

// Preserve a cell's text-align (parsed from pasted inline style) so spreadsheet numeric
// right-alignment survives a paste from FluxSheets. Applied to both body + header cells.
// SECURITY: the value is whitelisted to the four valid keywords in BOTH directions — a
// pasted `data-align` (or style) is attacker-controllable, so we must never store or
// re-emit an arbitrary string into the cell's style attribute (CSS-injection / beacon).
const ALIGN = new Set(["left", "center", "right", "justify"]);
const alignAttribute = {
  textAlign: {
    default: null as string | null,
    parseHTML: (el: HTMLElement) => {
      const v = el.style.textAlign || el.getAttribute("data-align") || "";
      return ALIGN.has(v) ? v : null;
    },
    renderHTML: (attrs: Record<string, unknown>) =>
      ALIGN.has(attrs.textAlign as string) ? { style: `text-align:${attrs.textAlign as string}` } : {},
  },
};

export const AlignedTableCell = TableCell.extend({
  addAttributes() {
    return { ...(this.parent?.() ?? {}), ...alignAttribute };
  },
});

export const AlignedTableHeader = TableHeader.extend({
  addAttributes() {
    return { ...(this.parent?.() ?? {}), ...alignAttribute };
  },
});
