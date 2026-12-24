/**
 * FluxSlate custom icon set — hand-authored inline SVG.
 *
 * Design system ("Editorial Line"):
 *   - viewBox 0 0 24 24, no fill, stroke = currentColor
 *   - default stroke width 1.75, round caps + round joins
 *   - a slightly geometric / constructed feel (sharp funnels & triangles,
 *     softly rounded-square containers, elongated confident check marks)
 *     tuned for a warm "commonplace book" writing app — intentionally
 *     distinct from any generic stock-icon silhouette.
 *
 * Every icon accepts { size = 16, className, strokeWidth = 1.75 } and spreads
 * arbitrary SVG props. Component names mirror the previous imports so a file can
 * migrate by changing only the import path. Each glyph emits a branded
 * `fs-icon fs-icon-<name>` class for styling/test selectors.
 */
import type { SVGProps, ReactNode } from "react";

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, "width" | "height"> {
  size?: number;
  strokeWidth?: number;
}

/** Factory: binds a kebab name + authored paths into a styled inline-SVG icon. */
function make(name: string, children: ReactNode) {
  const Icon = ({ size = 16, strokeWidth = 1.75, className, ...props }: IconProps) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={["fs-icon", `fs-icon-${name}`, className]
        .filter(Boolean)
        .join(" ")}
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
  Icon.displayName = name;
  return Icon;
}

/* ── Status & feedback ─────────────────────────────────────────────── */

export const AlertCircle = make("alert-circle", (
  <>
    <circle cx="12" cy="12" r="9" />
    <line x1="12" y1="8" x2="12" y2="12.5" />
    <path d="M12 16h.01" />
  </>
));

export const AlertTriangle = make("alert-triangle", (
  <>
    <path d="M12 3.5 2.4 20.5h19.2z" />
    <line x1="12" y1="10" x2="12" y2="14" />
    <path d="M12 17.5h.01" />
  </>
));

export const Info = make("info", (
  <>
    <circle cx="12" cy="12" r="9" />
    <line x1="12" y1="11" x2="12" y2="16" />
    <path d="M12 8h.01" />
  </>
));

export const CheckCircle = make("check-circle", (
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M8 12.3 10.7 15 16 9" />
  </>
));

export const XCircle = make("x-circle", (
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.2 9.2 14.8 14.8M14.8 9.2 9.2 14.8" />
  </>
));

export const ShieldAlert = make("shield-alert", (
  <>
    <path d="M12 3 5 5.7v5.1c0 4.1 2.9 6.9 7 8.2 4.1-1.3 7-4.1 7-8.2V5.7z" />
    <line x1="12" y1="8.5" x2="12" y2="12.5" />
    <path d="M12 15.5h.01" />
  </>
));

/* ── Marks ─────────────────────────────────────────────────────────── */

export const Check = make("check", <path d="M4 12.5 9 17.5 20 6.5" />);

export const CheckCheck = make("check-check", (
  <>
    <path d="M2 13 6 17 13 8.5" />
    <path d="M11 15.2 12.5 16.8 21 7" />
  </>
));

export const X = make("x", <path d="M6 6 18 18M18 6 6 18" />);

export const Plus = make("plus", <path d="M12 5v14M5 12h14" />);

export const Minus = make("minus", <path d="M5 12h14" />);

export const Circle = make("circle", <circle cx="12" cy="12" r="9" />);

export const Square = make("square", <rect x="4" y="4" width="16" height="16" rx="2.5" />);

/* ── Chevrons ──────────────────────────────────────────────────────── */

export const ChevronDown = make("chevron-down", <path d="M5 9 12 16 19 9" />);

export const ChevronUp = make("chevron-up", <path d="M5 15 12 8 19 15" />);

export const ChevronRight = make("chevron-right", <path d="M9 5 16 12 9 19" />);

/* ── Navigation / actions ──────────────────────────────────────────── */

export const Search = make("search", (
  <>
    <circle cx="10.5" cy="10.5" r="6" />
    <line x1="15" y1="15" x2="20" y2="20" />
  </>
));

export const Filter = make("filter", <path d="M3 5h18l-7 8v6l-4 2v-8z" />);

export const ArrowRightLeft = make("arrow-right-left", (
  <>
    <path d="M3 8h14" />
    <path d="M14 5 17 8 14 11" />
    <path d="M21 16H7" />
    <path d="M10 13 7 16 10 19" />
  </>
));

export const GitCompareArrows = make("git-compare-arrows", (
  <>
    <circle cx="6" cy="6" r="3" />
    <circle cx="18" cy="18" r="3" />
    <path d="M9 6h6a3 3 0 0 1 3 3v6" />
    <path d="M15 18H9a3 3 0 0 1-3-3V9" />
    <path d="M13.5 3.5 16 6l-2.5 2.5" />
    <path d="M10.5 20.5 8 18l2.5-2.5" />
  </>
));

export const LogIn = make("log-in", (
  <>
    <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
    <path d="M4 12h11" />
    <path d="M11 8 15 12 11 16" />
  </>
));

export const Upload = make("upload", (
  <>
    <path d="M12 15V4" />
    <path d="M7 9 12 4 17 9" />
    <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
  </>
));

export const Loader2 = make(
  "loader-2",
  /* three-quarter arc — spins via the caller's `animate-spin` class */
  <path d="M12 3a9 9 0 1 0 9 9" />
);

export const Trash2 = make("trash-2", (
  <>
    <path d="M4 7h16" />
    <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
    <line x1="10" y1="11" x2="10" y2="17" />
    <line x1="14" y1="11" x2="14" y2="17" />
  </>
));

/* ── View / workspace ──────────────────────────────────────────────── */

/* Focus mode — four framing corners closing in on a centered writing dot.
   Reads as "clear the desk and center the page", distinct from any crosshair. */
export const Focus = make("focus", (
  <>
    <path d="M4 8.5V6a2 2 0 0 1 2-2h2.5" />
    <path d="M15.5 4H18a2 2 0 0 1 2 2v2.5" />
    <path d="M20 15.5V18a2 2 0 0 1-2 2h-2.5" />
    <path d="M8.5 20H6a2 2 0 0 1-2-2v-2.5" />
    <circle cx="12" cy="12" r="2.4" />
  </>
));

/* Named sessions — a small stack of workspace snapshots (folded leaves). */
export const Layers = make("layers", (
  <>
    <path d="M12 3 21 8l-9 5-9-5z" />
    <path d="M3.5 12.5 12 17l8.5-4.5" />
    <path d="M3.5 16.5 12 21l8.5-4.5" />
  </>
));

/* ── Toggles ───────────────────────────────────────────────────────── */

export const ToggleLeft = make("toggle-left", (
  <>
    <rect x="2" y="7" width="20" height="10" rx="5" />
    <circle cx="8" cy="12" r="2.5" />
  </>
));

export const ToggleRight = make("toggle-right", (
  <>
    <rect x="2" y="7" width="20" height="10" rx="5" />
    <circle cx="16" cy="12" r="2.5" />
  </>
));

/* ── People ────────────────────────────────────────────────────────── */

export const Users = make("users", (
  <>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
    <path d="M16 5a3.5 3.5 0 0 1 0 7" />
    <path d="M17.5 15c2.2.5 3.5 2.3 3.5 5" />
  </>
));

export const UserPlus = make("user-plus", (
  <>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
    <path d="M19 8v6M16 11h6" />
  </>
));

/* ── Keys / security ───────────────────────────────────────────────── */

export const Key = make("key", (
  <>
    <circle cx="7.5" cy="15.5" r="4" />
    <path d="M10.4 12.6 20 3" />
    <path d="M16.5 6.5 19 9M14.5 8.5 17 11" />
  </>
));

export const KeyRound = make("key-round", (
  <>
    <circle cx="15" cy="9" r="6" />
    <circle cx="15" cy="9" r="1.7" />
    <path d="M10.8 13.2 3 21" />
    <path d="M6 18l2.5 2.5M4 20l2 2" />
  </>
));

/* ── Text formatting ───────────────────────────────────────────────── */

export const Bold = make("bold", (
  <>
    <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7z" />
    <path d="M7 12h7a3.5 3.5 0 0 1 0 7H7z" />
  </>
));

export const Italic = make("italic", (
  <>
    <line x1="19" y1="5" x2="11" y2="5" />
    <line x1="13" y1="19" x2="5" y2="19" />
    <line x1="15" y1="5" x2="9" y2="19" />
  </>
));

export const Underline = make("underline", (
  <>
    <path d="M6 4v6a6 6 0 0 0 12 0V4" />
    <line x1="5" y1="20" x2="19" y2="20" />
  </>
));

export const Strikethrough = make("strikethrough", (
  <>
    <line x1="4" y1="12" x2="20" y2="12" />
    <path d="M8 8a4 3 0 0 1 8 0" />
    <path d="M16 16a4 3 0 0 1-8 0" />
  </>
));

export const Type = make("type", (
  <>
    <path d="M4 7V5h16v2" />
    <path d="M12 5v14" />
    <path d="M9 19h6" />
  </>
));

export const Quote = make("quote", (
  <>
    <path d="M9 7H5a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h2v1c0 2-1 3-3 4" />
    <path d="M20 7h-4a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h2v1c0 2-1 3-3 4" />
  </>
));

export const Heading1 = make("heading-1", (
  <>
    <path d="M4 6v12M11 6v12M4 12h7" />
    <path d="M16.5 9.5 19 8v10" />
  </>
));

export const Heading2 = make("heading-2", (
  <>
    <path d="M4 6v12M11 6v12M4 12h7" />
    <path d="M15.6 9.2a2.3 2.3 0 0 1 4.4 1c0 1.3-1 2.1-2 3l-2.4 2.3h4.6" />
  </>
));

export const Heading3 = make("heading-3", (
  <>
    <path d="M4 6v12M11 6v12M4 12h7" />
    <path d="M15.6 9a2.2 2.2 0 1 1 3.4 2.5A2.2 2.2 0 1 1 15.6 15" />
  </>
));

/* ── Alignment ─────────────────────────────────────────────────────── */

export const AlignLeft = make("align-left", (
  <>
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="4" y1="12" x2="14" y2="12" />
    <line x1="4" y1="18" x2="17" y2="18" />
  </>
));

export const AlignCenter = make("align-center", (
  <>
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="7" y1="12" x2="17" y2="12" />
    <line x1="5" y1="18" x2="19" y2="18" />
  </>
));

export const AlignRight = make("align-right", (
  <>
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="10" y1="12" x2="20" y2="12" />
    <line x1="7" y1="18" x2="20" y2="18" />
  </>
));

/* ── Lists ─────────────────────────────────────────────────────────── */

export const List = make("list", (
  <>
    <line x1="8" y1="6" x2="20" y2="6" />
    <line x1="8" y1="12" x2="20" y2="12" />
    <line x1="8" y1="18" x2="20" y2="18" />
    <path d="M4 6h.01M4 12h.01M4 18h.01" />
  </>
));

export const ListOrdered = make("list-ordered", (
  <>
    <line x1="10" y1="6" x2="20" y2="6" />
    <line x1="10" y1="12" x2="20" y2="12" />
    <line x1="10" y1="18" x2="20" y2="18" />
    <path d="M4 4.8 5.6 4v5" />
    <path d="M4 14.6a1.1 1.1 0 0 1 2.1.4c0 .8-.9 1.3-2.1 2.5H6.1" />
  </>
));

export const ListChecks = make("list-checks", (
  <>
    <line x1="11" y1="6" x2="20" y2="6" />
    <line x1="11" y1="12" x2="20" y2="12" />
    <line x1="11" y1="18" x2="20" y2="18" />
    <path d="M3.5 6 5 7.5 7.5 4.5" />
    <path d="M3.5 17 5 18.5 7.5 15.5" />
  </>
));

/* ── Blocks & media ────────────────────────────────────────────────── */

export const Code2 = make("code-2", (
  <>
    <path d="M8 6 3 12 8 18" />
    <path d="M16 6 21 12 16 18" />
  </>
));

export const Calculator = make("calculator", (
  <>
    <rect x="5" y="3" width="14" height="18" rx="2.5" />
    <line x1="8" y1="7" x2="16" y2="7" />
    <path d="M8 11h.01M12 11h.01M16 11h.01M8 14.5h.01M12 14.5h.01M16 14.5h.01M8 18h.01M12 18h.01M16 18h.01" />
  </>
));

export const Columns2 = make("columns-2", (
  <>
    <rect x="4" y="4" width="16" height="16" rx="2.5" />
    <line x1="12" y1="4" x2="12" y2="20" />
  </>
));

export const Columns3 = make("columns-3", (
  <>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <line x1="9" y1="4" x2="9" y2="20" />
    <line x1="15" y1="4" x2="15" y2="20" />
  </>
));

export const Table2 = make("table-2", (
  <>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <line x1="3" y1="9.5" x2="21" y2="9.5" />
    <line x1="9" y1="4" x2="9" y2="20" />
  </>
));

export const ImageIcon = make("image", (
  <>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <circle cx="8.5" cy="9" r="1.6" />
    <path d="M3 16.5 8.5 11 13 15.5 16 12.5 21 17.5" />
  </>
));

export const Video = make("video", (
  <>
    <rect x="3" y="6" width="13" height="12" rx="2.5" />
    <path d="M16 10 21 7v10l-5-3z" />
  </>
));

export const Music = make("music", (
  <>
    <path d="M9 18V5l11-2v13" />
    <circle cx="6" cy="18" r="3" />
    <circle cx="17" cy="16" r="3" />
  </>
));

export const Mic = make("mic", (
  <>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M6 11a6 6 0 0 0 12 0" />
    <line x1="12" y1="17" x2="12" y2="21" />
    <line x1="8" y1="21" x2="16" y2="21" />
  </>
));

/* ── Objects ───────────────────────────────────────────────────────── */

export const Bookmark = make("bookmark", <path d="M6 4h12v16l-6-4.2L6 20z" />);

export const BookOpen = make("book-open", (
  <>
    <path d="M12 6C10 4.6 7 4.2 4 4.7v13c3-.5 6-.1 8 1.3" />
    <path d="M12 6c2-1.4 5-1.8 8-1.3v13c-3-.5-6-.1-8 1.3" />
    <path d="M12 6v13" />
  </>
));

export const Library = make("library", (
  <>
    <rect x="3" y="4" width="4" height="16" rx="1" />
    <rect x="8.5" y="4" width="4" height="16" rx="1" />
    <path d="M15 5.4 18.4 4.5 21.4 18l-3.4.9z" />
  </>
));

export const GraduationCap = make("graduation-cap", (
  <>
    <path d="M2 9 12 5l10 4-10 4z" />
    <path d="M6 11v5c0 1.1 2.7 2.5 6 2.5s6-1.4 6-2.5v-5" />
    <path d="M22 9v5.5" />
  </>
));

export const Globe = make("globe", (
  <>
    <circle cx="12" cy="12" r="9" />
    <line x1="3" y1="12" x2="21" y2="12" />
    <path d="M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
  </>
));

export const Paperclip = make(
  "paperclip",
  <path d="M20 11 11.5 19.5a4.5 4.5 0 0 1-6.4-6.4L14 4.7a3 3 0 0 1 4.2 4.2l-8.6 8.6a1.5 1.5 0 0 1-2.1-2.1L15.5 8" />
);

export const Paintbrush = make("paintbrush", (
  <>
    <path d="M18.5 2.5a2.1 2.1 0 0 1 3 3L14 13l-3-3z" />
    <path d="M11 10 5.5 15.5a3 3 0 1 0 4 4L15 14" />
    <path d="M6 16c-1.5 0-2 1-2 2 0 1.5-1 2-2 2" />
  </>
));

export const WifiOff = make("wifi-off", (
  <>
    <path d="M2.5 8.6C5.4 6.3 8.5 5.2 12 5.2c1 0 2 .1 3 .3" />
    <path d="M20 8c.5.3 1 .6 1.5 1" />
    <path d="M5.5 12c1.3-1 2.7-1.7 4.2-2.1" />
    <path d="M18.5 12c-.6-.5-1.3-.9-2-1.2" />
    <path d="M8.5 15.5c1-.8 2.2-1.2 3.5-1.2" />
    <path d="M12 19h.01" />
    <line x1="2" y1="2" x2="22" y2="22" />
  </>
));

/* ── Find-in-files & macros (additive feature glyphs) ──────────────── */

/* Find in files — a leaf with two text rules and a magnifier lens over its
   lower corner, distinct from the plain workspace Search glyph. */
export const FileSearch = make("file-search", (
  <>
    <path d="M13.5 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h4" />
    <path d="M13.5 3 19 8.5V11" />
    <line x1="8.5" y1="8" x2="12" y2="8" />
    <line x1="8.5" y1="11.5" x2="10.5" y2="11.5" />
    <circle cx="16" cy="16" r="3" />
    <line x1="18.2" y1="18.2" x2="21" y2="21" />
  </>
));

/* Macro replay — a looping arrow returning to its start (repeat the sequence). */
export const Repeat = make("repeat", (
  <>
    <path d="M4 10V9a3 3 0 0 1 3-3h10" />
    <path d="M14 3.5 17.5 6 14 8.5" />
    <path d="M20 14v1a3 3 0 0 1-3 3H7" />
    <path d="M10 20.5 6.5 18 10 15.5" />
  </>
));

/* Record — a ring with a solid centre dot (the classic capture affordance). */
export const RecordDot = make("record-dot", (
  <>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="3.5" fill="currentColor" stroke="none" />
  </>
));
