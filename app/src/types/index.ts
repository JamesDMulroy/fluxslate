export type Language =
  | "plaintext"
  | "html"
  | "css"
  | "javascript"
  | "typescript"
  | "json"
  | "markdown"
  | "latex"
  | "python"
  | "xml"
  | "sql"
  | "yaml"
  | "cpp"
  | "java"
  | "rust"
  | "go"
  | "php"
  | "csharp"
  | "kotlin"
  | "swift"
  | "bash"
  | "dockerfile"
  | "lua"
  | "groovy"
  | "fluxslate";

export type DocMode = "note" | "doc" | "database" | "wiki";

export type SessionRestore = "lastSession" | "newDoc" | "newNote";

export type PageSizeName = "letter" | "a4" | "legal" | "a5" | "b5" | "tabloid";

export interface PageDimensions {
  label: string;
  widthIn: number;
  heightIn: number;
}

/** Standard paper sizes in inches */
export const PAGE_SIZES: Record<PageSizeName, PageDimensions> = {
  letter:  { label: "US Letter (8.5 × 11\")",  widthIn: 8.5,  heightIn: 11 },
  a4:      { label: "A4 (8.27 × 11.69\")",     widthIn: 8.27, heightIn: 11.69 },
  legal:   { label: "US Legal (8.5 × 14\")",    widthIn: 8.5,  heightIn: 14 },
  a5:      { label: "A5 (5.83 × 8.27\")",       widthIn: 5.83, heightIn: 8.27 },
  b5:      { label: "B5 (6.93 × 9.84\")",       widthIn: 6.93, heightIn: 9.84 },
  tabloid: { label: "Tabloid (11 × 17\")",      widthIn: 11,   heightIn: 17 },
};

/** Convert inches to pixels at 96 DPI */
export function inToPx(inches: number): number {
  return Math.round(inches * 96);
}

export interface Tab {
  id: string;
  title: string;
  filePath: string | null;
  content: string;
  savedContent: string;
  language: Language;
  cursorLine: number;
  cursorCol: number;
  /** "note" = freeform, no page breaks; "doc" = page-aware with page breaks */
  docMode?: DocMode;
  /** Per-tab note font (set at creation from defaults, not affected by later settings changes) */
  noteFontFamily?: string;
  noteFontSize?: number;
  /** Per-tab document formatting (set at creation from defaults) */
  lineHeight?: number;
  paragraphSpacing?: number;
  /** Note mode: content width in px. Doc mode: ignored (derived from pageSize). */
  pageWidth?: number;
  pagePaddingX?: number;
  pagePaddingY?: number;
  firstLineIndent?: number;
  /** Doc mode only */
  pageSize?: PageSizeName;
  marginTop?: number;    // inches
  marginBottom?: number; // inches
  marginLeft?: number;   // inches
  marginRight?: number;  // inches
  /** Header text (shown in top margin of each page) */
  headerText?: string;
  /** Footer text (shown in bottom margin of each page). Use {page} for page number, {pages} for total. */
  footerText?: string;
  /** Header/footer alignment */
  headerAlign?: "left" | "center" | "right";
  footerAlign?: "left" | "center" | "right";
  /** Database mode: linked database ID */
  databaseId?: string;
  /** Inline comments */
  comments?: Comment[];
  /** Track changes / suggested edits mode */
  suggestingMode?: boolean;
  suggestedEdits?: SuggestedEdit[];
  /** Page icon (emoji string) */
  pageIcon?: string;
  /** Page cover image (URL or data URI) */
  coverImage?: string;
  /** Pinned tab — shown first in tab bar */
  pinned?: boolean;
  /** Starred/favorited — quick access in document browser */
  starred?: boolean;
  /** Document tags/labels for organization (supports nested: “project/client”) */
  tags?: string[];
  /** Folder assignment for document browser organization */
  folderId?: string | null;
  /** Hidden from normal lists but preserved in the workspace */
  archived?: boolean;
  /** Document writing language used by spell/grammar tooling */
  documentLanguage?: string;
  /** Per-document text direction */
  textDirection?: "ltr" | "rtl" | "auto";
  /** Authorship tracking spans (human vs AI) */
  authorshipSpans?: AuthorshipSpan[];
  /** Per-document spell check ignore list */
  spellIgnoreList?: string[];
  /** Document locked — prevents editing */
  locked?: boolean;
  /** Reason/description for lock */
  lockReason?: string;
  /** Structured document properties (status, owner, due date, custom fields) */
  properties?: DocumentProperty[];
  /** File had a UTF-8 BOM on load — preserve it on save. */
  hasBom?: boolean;
  /** Line ending style detected on load — preserve on save. */
  lineEnding?: "crlf" | "lf";
  /** Notebook-lite REPL state for this tab */
  notebook?: NotebookState;
}

export type NotebookLanguage = "python" | "javascript" | "powershell";

export interface NotebookCell {
  id: string;
  code: string;
  output: string | null;
  error: string | null;
  collapsed: boolean;
}

export interface NotebookState {
  language: NotebookLanguage;
  cells: NotebookCell[];
  updatedAt: number;
}

export type MacroActionType =
  | "newTab"
  | "newDoc"
  | "newCodeTab"
  | "renameActiveTab"
  | "updateActiveContent"
  | "openFilePath"
  | "toggleFolderSidebar"
  | "toggleGitPanel"
  | "toggleRepl";

export interface MacroActionStep {
  id: string;
  action: MacroActionType;
  payload?: Record<string, unknown>;
}

export interface MacroDefinition {
  id: string;
  name: string;
  createdAt: number;
  steps: MacroActionStep[];
}

export interface WorkspaceProfile {
  id: string;
  name: string;
  createdAt: number;
  projectRoot: string | null;
  activeTabId: string | null;
  tabs: Tab[];
  panelState: {
    showDocumentBrowser: boolean;
    showFolderSidebar: boolean;
    showGitPanel: boolean;
    showRepl: boolean;
    showTerminal: boolean;
  };
}

export interface FolderItem {
  id: string;
  name: string;
  parentId: string | null;
}

export interface TagDefinition {
  id: string;
  name: string;
  parentId: string | null;
  icon?: string;
}

/** Document property types */
export type DocumentPropertyType = "text" | "status" | "person" | "date" | "number" | "url" | "select" | "checkbox";

export interface DocumentProperty {
  id: string;
  name: string;
  type: DocumentPropertyType;
  value: string;
  /** Options for select/status types */
  options?: string[];
}

/** Built-in property definitions available by default */
export const DEFAULT_PROPERTY_TEMPLATES: Omit<DocumentProperty, 'id' | 'value'>[] = [
  { name: "Status", type: "status", options: ["Not started", "In progress", "Done", "Blocked"] },
  { name: "Owner", type: "person" },
  { name: "Due date", type: "date" },
  { name: "Priority", type: "select", options: ["Low", "Medium", "High", "Critical"] },
  { name: "Category", type: "text" },
];

/** Authorship source for content tracking */
export type AuthorshipSource = "human" | "ai";

/** Authorship span — tracks who wrote each range of text */
export interface AuthorshipSpan {
  from: number;
  to: number;
  source: AuthorshipSource;
  /** AI provider/model that generated this content, if source === "ai" */
  aiModel?: string;
  timestamp: number;
}

export interface Settings {
  theme: "dark" | "light";
  highContrast: boolean;
  locale: string;
  spellCheckLanguage: string;
  grammarCheckLanguage: string;
  installedDictionaries: string[];
  fontFamily: string;
  fontSize: number;
  noteFontFamily: string;
  noteFontSize: number;
  lineHeight: number;
  paragraphSpacing: number;
  pageWidth: number;
  pagePaddingX: number;
  pagePaddingY: number;
  firstLineIndent: number;
  /** Doc mode defaults */
  defaultPageSize: PageSizeName;
  defaultMarginTop: number;    // inches
  defaultMarginBottom: number; // inches
  defaultMarginLeft: number;   // inches
  defaultMarginRight: number;  // inches
  wordWrap: boolean;
  tabSize: number;
  lineNumbers: boolean;
  autoSave: boolean;
  autoSaveIntervalSec: number;
  accentColor: AccentColor;
  sessionRestore: SessionRestore;
  customFonts: string[];
  importedFonts: ImportedFont[];
  templates: DocumentTemplate[];
  newTabButtonOrder: ("doc" | "note" | "code" | "database" | "wiki")[];
  darkPageBg: string;
  darkDocText: string;
  lightPageBg: string;
  lightDocText: string;
  /** Focus mode: typewriter scrolling (keep active line centered) */
  typewriterMode: boolean;
  /** Focus mode: dim non-active paragraphs */
  focusDimming: "off" | "sentence" | "paragraph";
  /** Track authorship (human vs AI) */
  authorshipTracking: boolean;
  /** External editor command, e.g. "code" for a code editor; empty/"system" opens with OS default */
  externalEditor: string;
}

export interface DocumentTemplate {
  id: string;
  name: string;
  builtIn: boolean;
  noteFontFamily: string;
  noteFontSize: number;
  lineHeight: number;
  paragraphSpacing: number;
  pageWidth: number;
  pagePaddingX: number;
  pagePaddingY: number;
  firstLineIndent: number;
}

export const BUILT_IN_TEMPLATES: DocumentTemplate[] = [
  // --- Core ---
  { id: "tpl-default", name: "Default", builtIn: true, noteFontFamily: "Georgia, serif", noteFontSize: 16, lineHeight: 1.75, paragraphSpacing: 8, pageWidth: 820, pagePaddingX: 48, pagePaddingY: 32, firstLineIndent: 0 },
  { id: "tpl-compact", name: "Compact", builtIn: true, noteFontFamily: "Segoe UI, system-ui, sans-serif", noteFontSize: 13, lineHeight: 1.4, paragraphSpacing: 4, pageWidth: 700, pagePaddingX: 24, pagePaddingY: 16, firstLineIndent: 0 },
  { id: "tpl-wide", name: "Wide", builtIn: true, noteFontFamily: "Segoe UI, system-ui, sans-serif", noteFontSize: 15, lineHeight: 1.7, paragraphSpacing: 8, pageWidth: 1100, pagePaddingX: 32, pagePaddingY: 24, firstLineIndent: 0 },
  // --- Professional ---
  { id: "tpl-letter", name: "Letter", builtIn: true, noteFontFamily: "Times New Roman, serif", noteFontSize: 16, lineHeight: 1.5, paragraphSpacing: 12, pageWidth: 680, pagePaddingX: 72, pagePaddingY: 48, firstLineIndent: 24 },
  { id: "tpl-memo", name: "Memo", builtIn: true, noteFontFamily: "Arial, Helvetica, sans-serif", noteFontSize: 14, lineHeight: 1.5, paragraphSpacing: 10, pageWidth: 700, pagePaddingX: 56, pagePaddingY: 40, firstLineIndent: 0 },
  { id: "tpl-report", name: "Report", builtIn: true, noteFontFamily: "Cambria, Georgia, serif", noteFontSize: 15, lineHeight: 1.6, paragraphSpacing: 10, pageWidth: 720, pagePaddingX: 64, pagePaddingY: 48, firstLineIndent: 0 },
  { id: "tpl-resume", name: "Resume", builtIn: true, noteFontFamily: "Calibri, Segoe UI, sans-serif", noteFontSize: 13, lineHeight: 1.35, paragraphSpacing: 4, pageWidth: 680, pagePaddingX: 48, pagePaddingY: 36, firstLineIndent: 0 },
  { id: "tpl-legal", name: "Legal", builtIn: true, noteFontFamily: "Times New Roman, serif", noteFontSize: 16, lineHeight: 2.0, paragraphSpacing: 0, pageWidth: 680, pagePaddingX: 72, pagePaddingY: 48, firstLineIndent: 36 },
  { id: "tpl-contract", name: "Contract", builtIn: true, noteFontFamily: "Garamond, Georgia, serif", noteFontSize: 14, lineHeight: 1.6, paragraphSpacing: 8, pageWidth: 680, pagePaddingX: 72, pagePaddingY: 48, firstLineIndent: 0 },
  // --- Academic ---
  { id: "tpl-academic", name: "Academic", builtIn: true, noteFontFamily: "Times New Roman, serif", noteFontSize: 16, lineHeight: 2.0, paragraphSpacing: 0, pageWidth: 680, pagePaddingX: 72, pagePaddingY: 48, firstLineIndent: 36 },
  { id: "tpl-thesis", name: "Thesis", builtIn: true, noteFontFamily: "Times New Roman, serif", noteFontSize: 16, lineHeight: 2.0, paragraphSpacing: 0, pageWidth: 680, pagePaddingX: 90, pagePaddingY: 56, firstLineIndent: 36 },
  { id: "tpl-journal", name: "Journal", builtIn: true, noteFontFamily: "Georgia, serif", noteFontSize: 14, lineHeight: 1.6, paragraphSpacing: 6, pageWidth: 640, pagePaddingX: 40, pagePaddingY: 32, firstLineIndent: 0 },
  { id: "tpl-manuscript", name: "Manuscript", builtIn: true, noteFontFamily: "Courier New, monospace", noteFontSize: 16, lineHeight: 2.0, paragraphSpacing: 0, pageWidth: 680, pagePaddingX: 72, pagePaddingY: 72, firstLineIndent: 36 },
  // --- Creative ---
  { id: "tpl-novel", name: "Novel", builtIn: true, noteFontFamily: "Palatino Linotype, Palatino, serif", noteFontSize: 16, lineHeight: 1.8, paragraphSpacing: 0, pageWidth: 600, pagePaddingX: 64, pagePaddingY: 56, firstLineIndent: 28 },
  { id: "tpl-screenplay", name: "Screenplay", builtIn: true, noteFontFamily: "Courier New, monospace", noteFontSize: 16, lineHeight: 1.0, paragraphSpacing: 16, pageWidth: 680, pagePaddingX: 72, pagePaddingY: 48, firstLineIndent: 0 },
  { id: "tpl-poetry", name: "Poetry", builtIn: true, noteFontFamily: "Georgia, serif", noteFontSize: 16, lineHeight: 1.8, paragraphSpacing: 16, pageWidth: 560, pagePaddingX: 80, pagePaddingY: 64, firstLineIndent: 0 },
  { id: "tpl-blog", name: "Blog Post", builtIn: true, noteFontFamily: "Segoe UI, system-ui, sans-serif", noteFontSize: 17, lineHeight: 1.8, paragraphSpacing: 12, pageWidth: 740, pagePaddingX: 40, pagePaddingY: 32, firstLineIndent: 0 },
  // --- Technical ---
  { id: "tpl-technical", name: "Technical", builtIn: true, noteFontFamily: "Segoe UI, system-ui, sans-serif", noteFontSize: 14, lineHeight: 1.5, paragraphSpacing: 8, pageWidth: 780, pagePaddingX: 48, pagePaddingY: 36, firstLineIndent: 0 },
  { id: "tpl-code", name: "Code / Monospace", builtIn: true, noteFontFamily: "Cascadia Code, Consolas, monospace", noteFontSize: 14, lineHeight: 1.5, paragraphSpacing: 4, pageWidth: 900, pagePaddingX: 32, pagePaddingY: 24, firstLineIndent: 0 },
  { id: "tpl-wiki", name: "Wiki / Documentation", builtIn: true, noteFontFamily: "Inter, Segoe UI, sans-serif", noteFontSize: 15, lineHeight: 1.65, paragraphSpacing: 10, pageWidth: 860, pagePaddingX: 40, pagePaddingY: 32, firstLineIndent: 0 },
  // --- Notes ---
  { id: "tpl-meeting", name: "Meeting Notes", builtIn: true, noteFontFamily: "Segoe UI, system-ui, sans-serif", noteFontSize: 14, lineHeight: 1.5, paragraphSpacing: 6, pageWidth: 780, pagePaddingX: 40, pagePaddingY: 28, firstLineIndent: 0 },
  { id: "tpl-outline", name: "Outline", builtIn: true, noteFontFamily: "Segoe UI, system-ui, sans-serif", noteFontSize: 14, lineHeight: 1.4, paragraphSpacing: 2, pageWidth: 760, pagePaddingX: 32, pagePaddingY: 24, firstLineIndent: 0 },
  { id: "tpl-brainstorm", name: "Brainstorm", builtIn: true, noteFontFamily: "Segoe UI, system-ui, sans-serif", noteFontSize: 15, lineHeight: 1.6, paragraphSpacing: 8, pageWidth: 900, pagePaddingX: 24, pagePaddingY: 20, firstLineIndent: 0 },
  // --- Publishing ---
  { id: "tpl-newsletter", name: "Newsletter", builtIn: true, noteFontFamily: "Georgia, serif", noteFontSize: 15, lineHeight: 1.7, paragraphSpacing: 10, pageWidth: 640, pagePaddingX: 48, pagePaddingY: 40, firstLineIndent: 0 },
  { id: "tpl-newspaper", name: "Newspaper", builtIn: true, noteFontFamily: "Times New Roman, serif", noteFontSize: 14, lineHeight: 1.35, paragraphSpacing: 6, pageWidth: 700, pagePaddingX: 36, pagePaddingY: 28, firstLineIndent: 20 },
  { id: "tpl-ebook", name: "E-Book", builtIn: true, noteFontFamily: "Literata, Georgia, serif", noteFontSize: 17, lineHeight: 1.8, paragraphSpacing: 0, pageWidth: 580, pagePaddingX: 48, pagePaddingY: 40, firstLineIndent: 24 },
  // --- Minimal ---
  { id: "tpl-minimal", name: "Minimal", builtIn: true, noteFontFamily: "Inter, system-ui, sans-serif", noteFontSize: 15, lineHeight: 1.65, paragraphSpacing: 8, pageWidth: 680, pagePaddingX: 32, pagePaddingY: 24, firstLineIndent: 0 },
  { id: "tpl-distraction-free", name: "Distraction Free", builtIn: true, noteFontFamily: "Georgia, serif", noteFontSize: 18, lineHeight: 2.0, paragraphSpacing: 12, pageWidth: 560, pagePaddingX: 56, pagePaddingY: 48, firstLineIndent: 0 },
  // --- Business ---
  { id: "tpl-proposal", name: "Proposal", builtIn: true, noteFontFamily: "Calibri, Segoe UI, sans-serif", noteFontSize: 14, lineHeight: 1.5, paragraphSpacing: 10, pageWidth: 720, pagePaddingX: 64, pagePaddingY: 48, firstLineIndent: 0 },
  { id: "tpl-invoice", name: "Invoice", builtIn: true, noteFontFamily: "Arial, Helvetica, sans-serif", noteFontSize: 13, lineHeight: 1.4, paragraphSpacing: 6, pageWidth: 680, pagePaddingX: 48, pagePaddingY: 36, firstLineIndent: 0 },
  { id: "tpl-whitepaper", name: "White Paper", builtIn: true, noteFontFamily: "Cambria, Georgia, serif", noteFontSize: 15, lineHeight: 1.7, paragraphSpacing: 10, pageWidth: 700, pagePaddingX: 56, pagePaddingY: 44, firstLineIndent: 0 },
  // --- Education ---
  { id: "tpl-lesson-plan", name: "Lesson Plan", builtIn: true, noteFontFamily: "Segoe UI, system-ui, sans-serif", noteFontSize: 14, lineHeight: 1.55, paragraphSpacing: 8, pageWidth: 740, pagePaddingX: 48, pagePaddingY: 36, firstLineIndent: 0 },
  { id: "tpl-lab-report", name: "Lab Report", builtIn: true, noteFontFamily: "Times New Roman, serif", noteFontSize: 16, lineHeight: 2.0, paragraphSpacing: 0, pageWidth: 680, pagePaddingX: 72, pagePaddingY: 48, firstLineIndent: 0 },
  // --- Correspondence ---
  { id: "tpl-cover-letter", name: "Cover Letter", builtIn: true, noteFontFamily: "Calibri, Segoe UI, sans-serif", noteFontSize: 14, lineHeight: 1.5, paragraphSpacing: 12, pageWidth: 680, pagePaddingX: 72, pagePaddingY: 48, firstLineIndent: 0 },
  { id: "tpl-press-release", name: "Press Release", builtIn: true, noteFontFamily: "Arial, Helvetica, sans-serif", noteFontSize: 14, lineHeight: 1.5, paragraphSpacing: 10, pageWidth: 700, pagePaddingX: 64, pagePaddingY: 44, firstLineIndent: 0 },
  // --- Research ---
  { id: "tpl-literature-review", name: "Literature Review", builtIn: true, noteFontFamily: "Times New Roman, serif", noteFontSize: 16, lineHeight: 2.0, paragraphSpacing: 0, pageWidth: 680, pagePaddingX: 72, pagePaddingY: 48, firstLineIndent: 36 },
  { id: "tpl-grant-proposal", name: "Grant Proposal", builtIn: true, noteFontFamily: "Cambria, Georgia, serif", noteFontSize: 14, lineHeight: 1.6, paragraphSpacing: 8, pageWidth: 700, pagePaddingX: 64, pagePaddingY: 48, firstLineIndent: 0 },
  // --- Engineering ---
  { id: "tpl-sop", name: "SOP / Procedure", builtIn: true, noteFontFamily: "Arial, Helvetica, sans-serif", noteFontSize: 13, lineHeight: 1.5, paragraphSpacing: 8, pageWidth: 720, pagePaddingX: 56, pagePaddingY: 40, firstLineIndent: 0 },
  // --- Presentation & Marketing ---
  { id: "tpl-pitch-deck", name: "Pitch Deck Script", builtIn: true, noteFontFamily: "Calibri, Segoe UI, sans-serif", noteFontSize: 15, lineHeight: 1.6, paragraphSpacing: 14, pageWidth: 760, pagePaddingX: 56, pagePaddingY: 44, firstLineIndent: 0 },
  { id: "tpl-case-study", name: "Case Study", builtIn: true, noteFontFamily: "Georgia, serif", noteFontSize: 15, lineHeight: 1.7, paragraphSpacing: 10, pageWidth: 720, pagePaddingX: 56, pagePaddingY: 44, firstLineIndent: 0 },
  // --- Personal ---
  { id: "tpl-journal-diary", name: "Journal / Diary", builtIn: true, noteFontFamily: "Palatino Linotype, Palatino, serif", noteFontSize: 16, lineHeight: 1.8, paragraphSpacing: 10, pageWidth: 600, pagePaddingX: 56, pagePaddingY: 48, firstLineIndent: 0 },
  { id: "tpl-recipe", name: "Recipe", builtIn: true, noteFontFamily: "Segoe UI, system-ui, sans-serif", noteFontSize: 14, lineHeight: 1.5, paragraphSpacing: 8, pageWidth: 640, pagePaddingX: 48, pagePaddingY: 36, firstLineIndent: 0 },
  // --- Medical / Scientific ---
  { id: "tpl-patient-notes", name: "Patient Notes (SOAP)", builtIn: true, noteFontFamily: "Arial, Helvetica, sans-serif", noteFontSize: 13, lineHeight: 1.4, paragraphSpacing: 6, pageWidth: 700, pagePaddingX: 48, pagePaddingY: 36, firstLineIndent: 0 },
  // --- Government / Regulatory ---
  { id: "tpl-policy-doc", name: "Policy Document", builtIn: true, noteFontFamily: "Times New Roman, serif", noteFontSize: 14, lineHeight: 1.6, paragraphSpacing: 10, pageWidth: 700, pagePaddingX: 72, pagePaddingY: 48, firstLineIndent: 0 },
  { id: "tpl-incident-report", name: "Incident Report", builtIn: true, noteFontFamily: "Arial, Helvetica, sans-serif", noteFontSize: 13, lineHeight: 1.5, paragraphSpacing: 8, pageWidth: 700, pagePaddingX: 56, pagePaddingY: 40, firstLineIndent: 0 },
  // --- Creative Writing ---
  { id: "tpl-short-story", name: "Short Story", builtIn: true, noteFontFamily: "Palatino Linotype, Palatino, serif", noteFontSize: 16, lineHeight: 1.75, paragraphSpacing: 0, pageWidth: 620, pagePaddingX: 60, pagePaddingY: 52, firstLineIndent: 28 },
  // --- Social Media / Marketing ---
  { id: "tpl-social-media", name: "Social Media Plan", builtIn: true, noteFontFamily: "Segoe UI, system-ui, sans-serif", noteFontSize: 14, lineHeight: 1.5, paragraphSpacing: 10, pageWidth: 740, pagePaddingX: 40, pagePaddingY: 32, firstLineIndent: 0 },
  // --- Avalanche / Field Science ---
  { id: "tpl-field-observation", name: "Field Observation", builtIn: true, noteFontFamily: "Calibri, Segoe UI, sans-serif", noteFontSize: 13, lineHeight: 1.45, paragraphSpacing: 6, pageWidth: 720, pagePaddingX: 48, pagePaddingY: 36, firstLineIndent: 0 },
];

export interface ImportedFont {
  name: string;
  format: string;
  dataUrl: string;
}

export type AccentColor = "indigo" | "violet" | "blue" | "emerald" | "rose";

export const ACCENT_HEX: Record<AccentColor, { main: string; hover: string; glow: string }> = {
  indigo: { main: "#6366f1", hover: "#818cf8", glow: "#a5b4fc" },
  violet: { main: "#8b5cf6", hover: "#a78bfa", glow: "#c4b5fd" },
  blue: { main: "#3b82f6", hover: "#60a5fa", glow: "#93bbfd" },
  emerald: { main: "#10b981", hover: "#34d399", glow: "#6ee7b7" },
  rose: { main: "#f43f5e", hover: "#fb7185", glow: "#fda4af" },
};

export const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  highContrast: false,
  locale: "en-US",
  spellCheckLanguage: "en-US",
  grammarCheckLanguage: "en-US",
  installedDictionaries: ["en-US"],
  fontFamily: "Cascadia Code, JetBrains Mono, Fira Code, Consolas, monospace",
  fontSize: 14,
  noteFontFamily: "Source Serif 4, Georgia, serif",
  noteFontSize: 17,
  lineHeight: 1.7,
  paragraphSpacing: 10,
  pageWidth: 760,
  pagePaddingX: 64,
  pagePaddingY: 56,
  firstLineIndent: 0,
  defaultPageSize: "letter",
  defaultMarginTop: 1,
  defaultMarginBottom: 1,
  defaultMarginLeft: 1,
  defaultMarginRight: 1,
  wordWrap: true,
  tabSize: 2,
  lineNumbers: true,
  autoSave: false,
  autoSaveIntervalSec: 30,
  accentColor: "indigo",
  sessionRestore: "lastSession",
  customFonts: [],
  importedFonts: [],
  templates: [],
  newTabButtonOrder: ["doc", "note", "code", "database"],
  darkPageBg: "#ffffff",
  darkDocText: "#1a1a2e",
  lightPageBg: "#ffffff",
  lightDocText: "#1a1a2e",
  typewriterMode: false,
  focusDimming: "off",
  authorshipTracking: false,
  externalEditor: "code",
};

/** Font families for the rich note editor — massive list */
export const NOTE_FONT_FAMILIES = [
  // ── Serif ──────────────────────────────────────────
  { label: "Source Serif 4", value: "Source Serif 4, Georgia, serif", category: "serif" },
  { label: "Cormorant Garamond", value: "Cormorant Garamond, Georgia, serif", category: "serif" },
  { label: "Georgia", value: "Georgia, serif", category: "serif" },
  { label: "Times New Roman", value: "Times New Roman, serif", category: "serif" },
  { label: "Garamond", value: "Garamond, serif", category: "serif" },
  { label: "Cambria", value: "Cambria, serif", category: "serif" },
  { label: "Palatino Linotype", value: "Palatino Linotype, Book Antiqua, Palatino, serif", category: "serif" },
  { label: "Book Antiqua", value: "Book Antiqua, Palatino, serif", category: "serif" },
  { label: "Bodoni MT", value: "Bodoni MT, serif", category: "serif" },
  { label: "Calisto MT", value: "Calisto MT, serif", category: "serif" },
  { label: "Goudy Old Style", value: "Goudy Old Style, serif", category: "serif" },
  { label: "Rockwell", value: "Rockwell, serif", category: "serif" },
  { label: "Century Schoolbook", value: "Century Schoolbook, serif", category: "serif" },
  { label: "Baskerville Old Face", value: "Baskerville Old Face, serif", category: "serif" },
  { label: "Bell MT", value: "Bell MT, serif", category: "serif" },
  { label: "Constantia", value: "Constantia, serif", category: "serif" },
  { label: "Perpetua", value: "Perpetua, serif", category: "serif" },
  { label: "Sylfaen", value: "Sylfaen, serif", category: "serif" },
  // ── Sans-Serif ─────────────────────────────────────
  { label: "Segoe UI", value: "Segoe UI, system-ui, sans-serif", category: "sans" },
  { label: "Arial", value: "Arial, Helvetica, sans-serif", category: "sans" },
  { label: "Calibri", value: "Calibri, sans-serif", category: "sans" },
  { label: "Verdana", value: "Verdana, sans-serif", category: "sans" },
  { label: "Tahoma", value: "Tahoma, sans-serif", category: "sans" },
  { label: "Trebuchet MS", value: "Trebuchet MS, sans-serif", category: "sans" },
  { label: "Candara", value: "Candara, sans-serif", category: "sans" },
  { label: "Corbel", value: "Corbel, sans-serif", category: "sans" },
  { label: "Franklin Gothic", value: "Franklin Gothic Medium, sans-serif", category: "sans" },
  { label: "Gill Sans MT", value: "Gill Sans MT, sans-serif", category: "sans" },
  { label: "Century Gothic", value: "Century Gothic, sans-serif", category: "sans" },
  { label: "Tw Cen MT", value: "Tw Cen MT, sans-serif", category: "sans" },
  { label: "Lucida Sans", value: "Lucida Sans Unicode, Lucida Grande, sans-serif", category: "sans" },
  { label: "Aptos", value: "Aptos, Calibri, sans-serif", category: "sans" },
  { label: "Bahnschrift", value: "Bahnschrift, sans-serif", category: "sans" },
  { label: "Leelawadee UI", value: "Leelawadee UI, sans-serif", category: "sans" },
  { label: "Nirmala UI", value: "Nirmala UI, sans-serif", category: "sans" },
  // ── Display / Decorative ───────────────────────────
  { label: "Impact", value: "Impact, sans-serif", category: "display" },
  { label: "Copperplate Gothic", value: "Copperplate Gothic Bold, sans-serif", category: "display" },
  { label: "Stencil", value: "Stencil, sans-serif", category: "display" },
  { label: "Showcard Gothic", value: "Showcard Gothic, sans-serif", category: "display" },
  { label: "Playbill", value: "Playbill, serif", category: "display" },
  { label: "Harlow Solid Italic", value: "Harlow Solid Italic, cursive", category: "display" },
  { label: "Algerian", value: "Algerian, sans-serif", category: "display" },
  { label: "Berlin Sans FB", value: "Berlin Sans FB, sans-serif", category: "display" },
  { label: "Broadway", value: "Broadway, sans-serif", category: "display" },
  { label: "Castellar", value: "Castellar, serif", category: "display" },
  { label: "Cooper Black", value: "Cooper Black, serif", category: "display" },
  { label: "Elephant", value: "Elephant, serif", category: "display" },
  { label: "Forte", value: "Forte, sans-serif", category: "display" },
  { label: "Haettenschweiler", value: "Haettenschweiler, sans-serif", category: "display" },
  { label: "Magneto", value: "Magneto, sans-serif", category: "display" },
  { label: "Niagara Solid", value: "Niagara Solid, sans-serif", category: "display" },
  { label: "Old English Text", value: "Old English Text MT, serif", category: "display" },
  { label: "Onyx", value: "Onyx, serif", category: "display" },
  { label: "Wide Latin", value: "Wide Latin, serif", category: "display" },
  // ── Script / Handwriting ───────────────────────────
  { label: "Segoe Script", value: "Segoe Script, cursive", category: "script" },
  { label: "Segoe Print", value: "Segoe Print, cursive", category: "script" },
  { label: "Comic Sans MS", value: "Comic Sans MS, cursive", category: "script" },
  { label: "Lucida Handwriting", value: "Lucida Handwriting, cursive", category: "script" },
  { label: "Brush Script MT", value: "Brush Script MT, cursive", category: "script" },
  { label: "MV Boli", value: "MV Boli, cursive", category: "script" },
  { label: "Edwardian Script", value: "Edwardian Script ITC, cursive", category: "script" },
  { label: "French Script MT", value: "French Script MT, cursive", category: "script" },
  { label: "Freestyle Script", value: "Freestyle Script, cursive", category: "script" },
  { label: "Kunstler Script", value: "Kunstler Script, cursive", category: "script" },
  { label: "Mistral", value: "Mistral, cursive", category: "script" },
  { label: "Palace Script MT", value: "Palace Script MT, cursive", category: "script" },
  { label: "Pristina", value: "Pristina, cursive", category: "script" },
  { label: "Script MT Bold", value: "Script MT Bold, cursive", category: "script" },
  { label: "Viner Hand ITC", value: "Viner Hand ITC, cursive", category: "script" },
  // ── Monospace ──────────────────────────────────────
  { label: "Cascadia Code", value: "Cascadia Code, monospace", category: "mono" },
  { label: "Consolas", value: "Consolas, monospace", category: "mono" },
  { label: "Courier New", value: "Courier New, monospace", category: "mono" },
  { label: "Lucida Console", value: "Lucida Console, monospace", category: "mono" },
  { label: "OCR A Extended", value: "OCR A Extended, monospace", category: "mono" },
] as const;

export const NOTE_FONT_SIZES = [8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 20, 22, 24, 28, 32, 36, 42, 48, 56, 64, 72, 96] as const;

export const CODE_FONT_FAMILIES = [
  { label: "Cascadia Code", value: "Cascadia Code, JetBrains Mono, Fira Code, Consolas, monospace" },
  { label: "Cascadia Mono", value: "Cascadia Mono, Consolas, monospace" },
  { label: "Consolas", value: "Consolas, Courier New, monospace" },
  { label: "Courier New", value: "Courier New, monospace" },
  { label: "Lucida Console", value: "Lucida Console, monospace" },
  { label: "OCR A Extended", value: "OCR A Extended, monospace" },
  { label: "Terminal", value: "Terminal, monospace" },
  { label: "System Monospace", value: "monospace" },
] as const;

export const FONT_CATEGORIES = [
  { key: "serif", label: "Serif" },
  { key: "sans", label: "Sans-Serif" },
  { key: "display", label: "Display" },
  { key: "script", label: "Script" },
  { key: "mono", label: "Monospace" },
] as const;

/** FluxSlate Document format (.fxd) v3 — backwards-compatible with .fpd — rich content with doc mode */
export interface FluxSlateDocument {
  fluxslate: number;
  title: string;
  created: string;
  modified: string;
  format: "rich" | "plain";
  contentType: Language;
  docMode?: DocMode;
  pageSize?: PageSizeName;
  margins?: { top: number; bottom: number; left: number; right: number };
  headerFooter?: { headerText?: string; footerText?: string; headerAlign?: string; footerAlign?: string };
  /** Per-document typography settings — travel with the document on save/load */
  typography?: {
    noteFontFamily?: string;
    noteFontSize?: number;
    lineHeight?: number;
    paragraphSpacing?: number;
    pageWidth?: number;
    pagePaddingX?: number;
    pagePaddingY?: number;
    firstLineIndent?: number;
  };
  content: unknown; // TipTap JSON for rich, string for plain
}

/** Version history snapshot */
export interface VersionSnapshot {
  id: string;
  tabId: string;
  timestamp: string;
  title: string;
  content: string;
  /** Optional label, e.g. "Before major edit" */
  label?: string;
}

/** Wiki page node for knowledge base mode */
export interface WikiPage {
  id: string;
  title: string;
  parentId: string | null;
  content: string;
  created: string;
  modified: string;
  /** Page IDs that link to this page */
  backlinks: string[];
  /** Page icon (emoji string) */
  pageIcon?: string;
  /** Cover image URL */
  coverImage?: string;
}

/** Reply to a comment */
export interface CommentReply {
  id: string;
  text: string;
  author: string;
  createdAt: number;
}

/** Inline comment */
export interface Comment {
  id: string;
  text: string;
  author: string;
  createdAt: number;
  resolved: boolean;
  range: { from: number; to: number };
  replies?: CommentReply[];
}

/** Suggested edit (track changes) */
export interface SuggestedEdit {
  id: string;
  type: "insert" | "delete";
  author: string;
  createdAt: number;
  /** Position range in document */
  from: number;
  to: number;
}

/** Smart chip data */
export type SmartChipType = "mention" | "date" | "link";

export interface SmartChipData {
  type: SmartChipType;
  value: string;
  display: string;
}

/** Mail merge data source */
export interface MailMergeDataSource {
  headers: string[];
  rows: Record<string, string>[];
}

/** Mail merge configuration */
export interface MailMergeConfig {
  enabled: boolean;
  dataSource: MailMergeDataSource | null;
  /** Field placeholders use {{fieldName}} syntax */
  previewRow: number;
}
