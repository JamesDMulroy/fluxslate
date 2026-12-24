/**
 * Word-count logic shared by the StatusBar writing-goal control.
 *
 * The workspace tab's on-disk `content` is the single source of truth, so the
 * same counting works for every tab kind:
 *   - rich note / markdown → markdown or plain text, counted directly
 *   - native .fxd/.fpd doc  → TipTap/ProseMirror JSON, walked for its text nodes
 *   - code / plain text     → the raw text, split on whitespace
 *
 * Pure + dependency-free so it is unit-testable and identical for rich and code
 * tabs (the StatusBar feeds it `wsTab.content` in both branches).
 */

interface RichNode {
  text?: string;
  content?: unknown[];
}

/**
 * Reduce a tab's raw content to the plain text a human would count as words.
 *
 * The TipTap/ProseMirror JSON walk (pulling `text` leaves out of a
 * `content:[{text}]` shape) is applied ONLY to real FluxSlate rich docs
 * (`isRichDoc` — a .fxd/.fpd tab). Every other tab is returned verbatim: a plain
 * text, markdown, or code file, and — crucially — a plain JSON file that merely
 * happens to share the TipTap shape (a CMS/localization export opened as a plain
 * file) is counted as raw text, so its real words are not silently collapsed to
 * a couple of fragment strings. Rich docs whose JSON yields no prose still fall
 * back to raw counting.
 */
export function extractPlainText(content: string, isRichDoc = false): string {
  if (!content) return "";
  if (isRichDoc) {
    const trimmed = content.trimStart();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        const walk = (node: unknown): string => {
          if (!node || typeof node !== "object") return "";
          const n = node as RichNode;
          if (typeof n.text === "string") return n.text;
          if (Array.isArray(n.content)) return n.content.map(walk).join(" ");
          return "";
        };
        const out = walk(JSON.parse(content)).trim();
        // Only treat it as a document if we actually pulled prose out of it — a
        // rich doc whose JSON has no text nodes falls back to raw counting.
        if (out) return out;
      } catch {
        /* not JSON — fall through to raw text */
      }
    }
  }
  return content;
}

/**
 * Count words in a tab's content (whitespace-delimited, structure-aware).
 * `isRichDoc` gates the TipTap-JSON walk (see `extractPlainText`); pass it for
 * .fxd/.fpd rich docs only so plain/code tabs are always counted raw.
 */
export function countWords(content: string, isRichDoc = false): number {
  const text = extractPlainText(content, isRichDoc).trim();
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

export interface GoalProgress {
  count: number;
  goal: number;
  /** Completion as an integer percentage, clamped to 0–100. */
  percent: number;
  /** Words still to write; 0 once the goal is met or exceeded. */
  remaining: number;
  /** True once the count reaches the goal (a real, positive goal). */
  complete: boolean;
}

/** Derive the live progress state for a word-count goal. */
export function goalProgress(count: number, goal: number): GoalProgress {
  const safeGoal = Number.isFinite(goal) && goal > 0 ? Math.floor(goal) : 0;
  const safeCount = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  const percent = safeGoal > 0 ? Math.min(100, Math.round((safeCount / safeGoal) * 100)) : 0;
  return {
    count: safeCount,
    goal: safeGoal,
    percent,
    remaining: Math.max(0, safeGoal - safeCount),
    complete: safeGoal > 0 && safeCount >= safeGoal,
  };
}
