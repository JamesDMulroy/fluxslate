export type AIAction =
  | "rewrite"
  | "expand"
  | "summarize"
  | "fix-grammar"
  | "translate"
  | "make-formal"
  | "make-casual"
  | "explain";

export const AI_ACTIONS: { id: AIAction; label: string }[] = [
  { id: "rewrite", label: "Rewrite" },
  { id: "expand", label: "Expand" },
  { id: "summarize", label: "Summarize" },
  { id: "fix-grammar", label: "Fix Grammar" },
  { id: "translate", label: "Translate" },
  { id: "make-formal", label: "Make Formal" },
  { id: "make-casual", label: "Make Casual" },
  { id: "explain", label: "Explain" },
];

export const TRANSLATE_LANGUAGES = [
  "Spanish",
  "French",
  "German",
  "Japanese",
  "Chinese",
  "Korean",
  "Portuguese",
] as const;

export type TranslateLanguage = (typeof TRANSLATE_LANGUAGES)[number];

export function buildPrompt(action: AIAction | "custom", text: string, extra?: string): string {
  switch (action) {
    case "rewrite":
      return `Rewrite the following text to improve clarity and flow while preserving the original meaning. Return only the rewritten text, no explanations:\n\n${text}`;
    case "expand":
      return `Expand the following text with more detail, examples, or supporting points. Keep the same tone and style. Return only the expanded text, no explanations:\n\n${text}`;
    case "summarize":
      return `Summarize the following text concisely. Return only the summary, no explanations:\n\n${text}`;
    case "fix-grammar":
      return `Fix any grammar, spelling, and punctuation errors in the following text. Return only the corrected text, no explanations:\n\n${text}`;
    case "translate":
      return `Translate the following text to ${extra ?? "Spanish"}. Return only the translation, no explanations:\n\n${text}`;
    case "make-formal":
      return `Rewrite the following text in a formal, professional tone. Return only the rewritten text, no explanations:\n\n${text}`;
    case "make-casual":
      return `Rewrite the following text in a casual, conversational tone. Return only the rewritten text, no explanations:\n\n${text}`;
    case "explain":
      return `Explain the following text in simple terms. Provide a clear explanation:\n\n${text}`;
    case "custom":
      return `${extra ?? "Process the following text"}:\n\n${text}`;
    default:
      return text;
  }
}
