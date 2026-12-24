import type { Editor } from "@tiptap/react";

/**
 * Locate query occurrences inside a live TipTap editor's document, returning
 * ProseMirror {from,to} ranges. This mirrors FindReplaceBar.getDocPositions so
 * a jump from the Find-in-files panel selects text the same way the in-document
 * find does. Used read-only against the editor exposed by the editor handle's
 * getEditor() — it never modifies the frozen editor.
 *
 * Note: for code tabs the editor's text is byte-identical to the file, so
 * occurrence order matches the file's; for rich (markdown/note) tabs the
 * rendered text can differ from the markdown source, so the jump is
 * best-effort (falls back to the first occurrence, or none).
 */
export function editorMatchPositions(
  editor: Editor,
  query: string,
  opts: { caseSensitive?: boolean; wholeWord?: boolean } = {},
): { from: number; to: number }[] {
  if (!query) return [];
  const { caseSensitive = false, wholeWord = false } = opts;
  const needle = caseSensitive ? query : query.toLowerCase();
  const results: { from: number; to: number }[] = [];

  editor.state.doc.descendants((node, pos) => {
    if (!node.isText) return;
    const text = caseSensitive ? node.text ?? "" : (node.text ?? "").toLowerCase();
    let start = 0;
    while (true) {
      const idx = text.indexOf(needle, start);
      if (idx === -1) break;
      if (wholeWord) {
        const before = idx > 0 ? text[idx - 1] : " ";
        const after = idx + needle.length < text.length ? text[idx + needle.length] : " ";
        if (/\w/.test(before) || /\w/.test(after)) {
          start = idx + 1;
          continue;
        }
      }
      const from = pos + idx;
      results.push({ from, to: from + query.length });
      start = idx + 1;
    }
  });

  return results;
}

/**
 * Select the `occurrenceIndex`-th match of `query` in the editor and scroll it
 * into view. Returns true if a match was selected. Clamps out-of-range indices
 * to the last match and falls back to the first when none aligns.
 */
export function selectMatchInEditor(
  editor: Editor,
  query: string,
  occurrenceIndex: number,
  opts: { caseSensitive?: boolean; wholeWord?: boolean } = {},
): boolean {
  const positions = editorMatchPositions(editor, query, opts);
  if (positions.length === 0) return false;
  const pos = positions[Math.min(Math.max(0, occurrenceIndex), positions.length - 1)] ?? positions[0];
  editor.chain().focus().setTextSelection(pos).run();
  try {
    const domEl = editor.view.domAtPos(pos.from);
    const el = domEl.node instanceof HTMLElement ? domEl.node : domEl.node.parentElement;
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  } catch {
    /* coords unavailable (empty/detached doc) */
  }
  return true;
}
