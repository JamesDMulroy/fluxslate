/**
 * Pure macro model + serialization for the Macro recorder.
 *
 * A macro is a named, ordered list of high-level editor steps. The only step
 * type in this minimal-but-real version is `insertText`: the text the user
 * typed while recording, captured from the TipTap/ProseMirror transaction
 * stream (see MacroPanel) and replayed via the editor's `insertContent`
 * command. This keeps the whole feature additive — nothing here touches the
 * frozen editor internals; it only reads step JSON the editor already emits and
 * writes through the public command API.
 *
 * Everything in this file is framework-free so it is unit-testable in the node
 * vitest env.
 */

export interface MacroInsertStep {
  type: "insertText";
  text: string;
}

export type MacroStep = MacroInsertStep;

export interface Macro {
  id: string;
  name: string;
  steps: MacroStep[];
  createdAt: number;
}

export const MACROS_STORAGE_KEY = "fluxslate.macros";

/** A minimal shape for a ProseMirror step's JSON — only what we read. */
export interface StepJsonLike {
  stepType?: string;
  slice?: { content?: unknown; openStart?: number; openEnd?: number } | null;
}

interface PmNodeJson {
  type?: string;
  text?: string;
  content?: PmNodeJson[];
}

const nodeText = (node: PmNodeJson): string => {
  if (typeof node.text === "string") return node.text;
  if (Array.isArray(node.content)) return node.content.map(nodeText).join("");
  return "";
};

/**
 * Extract the inserted text from a single ProseMirror step's JSON. Returns "" for
 * pure deletions, non-replace steps, or malformed input — so a caller can simply
 * append the result and drop empties. Handles nested block content recursively.
 */
export function insertedTextFromStepJSON(step: StepJsonLike | null | undefined): string {
  if (!step) return "";
  if (step.stepType !== "replace" && step.stepType !== "replaceAround") return "";
  const content = step.slice?.content;
  if (!Array.isArray(content)) return "";
  return (content as PmNodeJson[]).map(nodeText).join("");
}

/**
 * The fragment a single step contributes to a recording. This is the text it
 * inserts (via {@link insertedTextFromStepJSON}) OR a literal newline `"\n"` when
 * the step is a line/paragraph break with no text of its own — an Enter that
 * splits a block (ReplaceStep with open, empty block nodes on both sides) or a
 * Shift+Enter hard break. Without this, multi-paragraph recordings replayed as a
 * single run-on line because splitBlock steps carry no text and were dropped.
 */
/**
 * True for a transaction the user made (typing, paste, Enter). Programmatic loads
 * (setContent with emitUpdate: false sets "preventUpdate") and Yjs sync ("y-sync$")
 * change the document too, but are not input: recording them put a tab's whole
 * loaded text into a macro when the user switched tabs mid-recording.
 */
export function isUserEditTransaction(tr: { docChanged: boolean; getMeta: (key: string) => unknown }): boolean {
  if (!tr.docChanged) return false;
  if (tr.getMeta("preventUpdate")) return false;
  if (tr.getMeta("y-sync$") !== undefined) return false;
  return true;
}

export function recordedFragmentFromStepJSON(step: StepJsonLike | null | undefined): string {
  const text = insertedTextFromStepJSON(step);
  if (text) return text;
  if (!step || (step.stepType !== "replace" && step.stepType !== "replaceAround")) return "";
  const content = step.slice?.content;
  if (!Array.isArray(content) || content.length === 0) return "";
  const nodes = content as PmNodeJson[];
  const hasHardBreak = nodes.some((n) => n.type === "hardBreak");
  const isBlockSplit =
    nodes.length >= 2 &&
    nodes.every((n) => n.type !== "text" && n.type !== "hardBreak" && nodeText(n) === "") &&
    (step.slice?.openStart ?? 0) > 0 &&
    (step.slice?.openEnd ?? 0) > 0;
  return hasHardBreak || isBlockSplit ? "\n" : "";
}

/**
 * Fold a raw sequence of recorded insert-text fragments into a normalized step
 * list, concatenating consecutive characters that arrived as separate
 * transactions (typing emits one transaction per keystroke) into single steps
 * so a replay reads as one coherent insertion rather than N single-char ones.
 */
export function foldInsertFragments(fragments: string[]): MacroStep[] {
  const steps: MacroStep[] = [];
  let buffer = "";
  for (const fragment of fragments) {
    if (!fragment) continue;
    buffer += fragment;
  }
  if (buffer) steps.push({ type: "insertText", text: buffer });
  return steps;
}

/** The full text a macro inserts when replayed (concatenation of its steps). */
export function macroPlainText(macro: Pick<Macro, "steps">): string {
  return macro.steps.map((s) => (s.type === "insertText" ? s.text : "")).join("");
}

/** A ProseMirror inline node accepted by TipTap `insertContent`. */
export type MacroInsertNode = { type: "text"; text: string } | { type: "hardBreak" };

/**
 * Build the ProseMirror `insertContent` payload that replays `text` as PLAIN
 * TEXT. This is the fix for the replay-corruption blocker: passing a raw string
 * to `insertContent` makes TipTap parse it as HTML, so `if (a < b) & c` would be
 * mangled (`<b>` read as a tag, `&…` entity-decoded). Emitting explicit text
 * nodes guarantees `<`, `>`, `&` round-trip literally.
 *
 * In a code block newlines stay literal inside a single text node (a code block's
 * text preserves `\n`); elsewhere each newline becomes a `hardBreak` node so a
 * multi-paragraph macro replays with its line breaks intact rather than run-on.
 * Empty text segments are never emitted (ProseMirror text nodes cannot be empty).
 */
export function macroInsertContent(text: string, inCodeBlock: boolean): MacroInsertNode[] {
  if (!text) return [];
  if (inCodeBlock) return [{ type: "text", text }];
  const out: MacroInsertNode[] = [];
  const parts = text.split("\n");
  parts.forEach((part, i) => {
    if (part.length > 0) out.push({ type: "text", text: part });
    if (i < parts.length - 1) out.push({ type: "hardBreak" });
  });
  return out;
}

let idCounter = 0;
const makeId = (): string => {
  idCounter += 1;
  return `macro-${Date.now().toString(36)}-${idCounter}`;
};

/** Build a validated macro from a name + steps (name trimmed, id assigned). */
export function newMacro(name: string, steps: MacroStep[]): Macro {
  return {
    id: makeId(),
    name: name.trim(),
    steps: steps.filter((s) => s.type === "insertText" && s.text.length > 0),
    createdAt: Date.now(),
  };
}

const isMacroStep = (value: unknown): value is MacroStep =>
  !!value &&
  typeof value === "object" &&
  (value as MacroStep).type === "insertText" &&
  typeof (value as MacroStep).text === "string";

const isMacro = (value: unknown): value is Macro =>
  !!value &&
  typeof value === "object" &&
  typeof (value as Macro).id === "string" &&
  typeof (value as Macro).name === "string" &&
  (value as Macro).name.trim().length > 0 &&
  Array.isArray((value as Macro).steps);

/** Serialize the macro list to a stable JSON string (for localStorage). */
export function serializeMacros(macros: Macro[]): string {
  return JSON.stringify({ macros });
}

/** Parse a macro list from JSON, dropping malformed entries/steps. Never throws. */
export function parseMacros(raw: string | null | undefined): Macro[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as { macros?: unknown };
    if (!parsed || !Array.isArray(parsed.macros)) return [];
    return parsed.macros.filter(isMacro).map((m) => ({
      id: m.id,
      name: m.name.trim(),
      createdAt: typeof m.createdAt === "number" ? m.createdAt : 0,
      steps: (m.steps as unknown[]).filter(isMacroStep) as MacroStep[],
    }));
  } catch {
    return [];
  }
}

/** Add or replace a macro by name (case-insensitive), newest kept, sorted by name. */
export function upsertMacro(macros: Macro[], macro: Macro): Macro[] {
  const key = macro.name.trim().toLowerCase();
  const without = macros.filter((m) => m.name.trim().toLowerCase() !== key);
  return [...without, macro].sort((a, b) => a.name.localeCompare(b.name));
}

/** Remove a macro by id. */
export function removeMacro(macros: Macro[], id: string): Macro[] {
  return macros.filter((m) => m.id !== id);
}
