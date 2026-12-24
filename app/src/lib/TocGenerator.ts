import type { Editor } from "@tiptap/core";

export interface TocEntry {
  level: number;
  text: string;
  pos: number;
}

export function generateToc(editor: Editor): TocEntry[] {
  const entries: TocEntry[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "heading") {
      const text = node.textContent.trim();
      if (text) entries.push({ level: node.attrs.level ?? 1, text, pos });
    }
  });
  return entries;
}

export function renderToc(container: HTMLElement, entries: TocEntry[], editor: Editor): void {
  if (entries.length === 0) {
    container.innerHTML = `<div style="padding:12px 16px;border:1px dashed var(--border,#555);border-radius:6px;color:var(--text-muted,#888);font-size:13px;">
      <strong>Table of Contents</strong><br/>Add headings to generate entries.
    </div>`;
    return;
  }
  const items = entries.map((h) => {
    const indent = (h.level - 1) * 16;
    const fontSize = h.level === 1 ? 14 : h.level === 2 ? 13 : 12;
    const weight = h.level === 1 ? 600 : 400;
    return `<div style="padding:2px 0 2px ${indent}px;font-size:${fontSize}px;font-weight:${weight};cursor:pointer;color:var(--text-primary,#e0e0e0);" data-toc-pos="${h.pos}" class="toc-entry">${escapeHtml(h.text)}</div>`;
  }).join("");
  container.innerHTML = `<div style="padding:12px 16px;border:1px solid var(--border,#444);border-radius:6px;margin:8px 0;">
    <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted,#888);margin-bottom:6px;font-weight:600;">Table of Contents</div>
    ${items}
  </div>`;
  container.querySelectorAll(".toc-entry").forEach((el) => {
    el.addEventListener("click", () => {
      const pos = parseInt((el as HTMLElement).dataset.tocPos || "0", 10);
      (editor.commands as any).focus?.();
      (editor.commands as any).setTextSelection?.(pos + 1);
      const domAtPos = (editor as any).view.domAtPos(pos);
      const target = domAtPos?.node instanceof HTMLElement ? domAtPos.node : domAtPos?.node?.parentElement;
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  });
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
