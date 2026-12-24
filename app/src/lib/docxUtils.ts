import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  ExternalHyperlink,
  Table,
  TableRow,
  TableCell,
  WidthType,
  LevelFormat,
  AlignmentType,
} from "docx";

/**
 * Convert plain text or HTML content to a .docx ArrayBuffer.
 */
export async function textToDocx(content: string, title?: string): Promise<Uint8Array> {
  const lines = content.split("\n");
  const children: Paragraph[] = [];

  for (const line of lines) {
    if (line.trim() === "") {
      children.push(new Paragraph({ children: [] }));
    } else {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: line })],
        })
      );
    }
  }

  const doc = new Document({
    title: title ?? "Untitled",
    sections: [{ children }],
  });

  return Packer.toBuffer(doc) as Promise<Uint8Array>;
}

// ---------------------------------------------------------------------------
// Rich (TipTap JSON) -> DOCX
//
// This exporter produces GENUINE Word structure so a .docx opened in Word behaves
// like a native document (real numbered/bulleted lists, real tables, real outline
// headings) rather than a flattened approximation:
//   - bullet/ordered lists emit <w:numPr> via a per-list numbering definition (so Word
//     re-numbers on edit, indents, and restarts each ordered list) instead of a literal
//     "• "/"1. " text prefix.
//   - headings map 1..6 to Word Heading1..Heading6 (no clamp at 3).
//   - tables become real <w:tbl> rows/cells (with an optional header row).
//   - inline marks honor link (ExternalHyperlink) and inline code (monospace run) in
//     addition to bold/italic/underline/strike.
// ---------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Node = any;
type NumberingConfig = { reference: string; levels: ReturnType<typeof buildLevels> };

const MONOSPACE_FONT = "Courier New";
const LIST_INDENT_TWIPS = 720; // 0.5in per nesting level
const HANGING_TWIPS = 360;

/** Build the level definitions (0..5) for one list's numbering reference. */
function buildLevels(kind: "bullet" | "ordered") {
  const bulletGlyphs = ["•", "◦", "▪"]; // • ◦ ▪ cycled by depth
  return [0, 1, 2, 3, 4, 5].map((i) => ({
    level: i,
    format: kind === "ordered" ? LevelFormat.DECIMAL : LevelFormat.BULLET,
    text: kind === "ordered" ? `%${i + 1}.` : bulletGlyphs[i % bulletGlyphs.length],
    alignment: AlignmentType.LEFT,
    ...(kind === "ordered" ? { start: 1 } : {}),
    style: {
      paragraph: {
        indent: { left: LIST_INDENT_TWIPS * (i + 1), hanging: HANGING_TWIPS },
      },
    },
  }));
}

/** Map a TipTap heading level (1..6) to a Word HeadingLevel; clamp only out-of-range. */
function headingLevelFor(level: number): (typeof HeadingLevel)[keyof typeof HeadingLevel] {
  switch (level) {
    case 1:
      return HeadingLevel.HEADING_1;
    case 2:
      return HeadingLevel.HEADING_2;
    case 3:
      return HeadingLevel.HEADING_3;
    case 4:
      return HeadingLevel.HEADING_4;
    case 5:
      return HeadingLevel.HEADING_5;
    case 6:
      return HeadingLevel.HEADING_6;
    default:
      return level < 1 ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_6;
  }
}

/**
 * Build the inline children of a paragraph, honoring bold/italic/underline/strike plus
 * link (ExternalHyperlink) and inline code (monospace run). A text node carrying a link
 * mark is wrapped in an ExternalHyperlink so Word renders a real clickable hyperlink.
 */
function buildInlineChildren(content: Node[] | undefined): Array<TextRun | ExternalHyperlink> {
  const out: Array<TextRun | ExternalHyperlink> = [];
  for (const inline of content ?? []) {
    if (inline?.type === "text" && inline.text) {
      const marks: Array<{ type: string; attrs?: { href?: string } }> = inline.marks ?? [];
      const has = (t: string) => marks.some((m) => m.type === t);
      const linkMark = marks.find((m) => m.type === "link");
      const isCode = has("code");
      const run = new TextRun({
        text: inline.text,
        bold: has("bold"),
        italics: has("italic"),
        underline: has("underline") ? {} : undefined,
        strike: has("strike"),
        ...(isCode ? { font: MONOSPACE_FONT } : {}),
      });
      if (linkMark) {
        out.push(new ExternalHyperlink({ link: linkMark.attrs?.href ?? "", children: [run] }));
      } else {
        out.push(run);
      }
    }
  }
  return out;
}

/** Build the runs for a heading: text is kept bold and inline marks/links are intentionally
 * flattened to plain bold text (headings never carried link/code marks in this editor). */
function buildHeadingChildren(content: Node[] | undefined): Array<TextRun | ExternalHyperlink> {
  const out: Array<TextRun | ExternalHyperlink> = [];
  for (const inline of content ?? []) {
    if (inline?.type === "text" && inline.text) {
      out.push(new TextRun({ text: inline.text, bold: true }));
    }
  }
  return out;
}

/**
 * Emit a bullet/ordered list (recursively, including nested lists) as real Word list
 * paragraphs. Each list node gets its own numbering reference (so ordered lists restart
 * and mixed nesting keeps the right glyph/format); nesting depth drives the numbering
 * level, giving Word-native indentation.
 */
function emitList(
  listNode: Node,
  depth: number,
  out: Array<Paragraph | Table>,
  numbering: NumberingConfig[]
): void {
  const kind: "bullet" | "ordered" = listNode.type === "orderedList" ? "ordered" : "bullet";
  const reference = `flux-list-${numbering.length}`;
  numbering.push({ reference, levels: buildLevels(kind) });

  for (const item of listNode.content ?? []) {
    if (item?.type !== "listItem" || !item.content) continue;
    for (const child of item.content) {
      if (child?.type === "bulletList" || child?.type === "orderedList") {
        emitList(child, depth + 1, out, numbering);
      } else if (child?.type === "paragraph") {
        out.push(
          new Paragraph({
            numbering: { reference, level: depth },
            children: buildInlineChildren(child.content),
          })
        );
      } else if (child?.type === "table") {
        // A table nested inside a list item: emit it as a real table rather than dropping it.
        // (It sits between numbered paragraphs; Word renders it inline with the list.)
        out.push(buildTable(child));
      } else if (child) {
        // Any other block nested in a list item (blockquote, codeBlock, …): don't drop it
        // silently — emit its text as a numbered paragraph so no content vanishes.
        out.push(
          new Paragraph({
            numbering: { reference, level: depth },
            children: buildInlineChildren(child.content),
          })
        );
      }
    }
  }
}

/** Convert a TipTap table node into a real docx Table (rows/cells, optional header row). */
function buildTable(tableNode: Node): Table {
  const rows: TableRow[] = [];
  for (const rowNode of tableNode.content ?? []) {
    if (rowNode?.type !== "tableRow") continue;
    const cellNodes: Node[] = rowNode.content ?? [];
    // A row is a header row when its cells are marked as header cells, or the row is flagged.
    const isHeader =
      rowNode.attrs?.header === true ||
      (cellNodes.length > 0 && cellNodes.every((c) => c?.type === "tableHeader"));
    const cells: TableCell[] = [];
    for (const cellNode of cellNodes) {
      if (cellNode?.type !== "tableCell" && cellNode?.type !== "tableHeader") continue;
      const cellParas: Paragraph[] = [];
      for (const para of cellNode.content ?? []) {
        if (para?.type === "paragraph") {
          cellParas.push(new Paragraph({ children: buildInlineChildren(para.content) }));
        }
      }
      // Word requires at least one paragraph per cell.
      if (cellParas.length === 0) cellParas.push(new Paragraph({ children: [] }));
      cells.push(new TableCell({ children: cellParas }));
    }
    if (cells.length > 0) rows.push(new TableRow({ children: cells, tableHeader: isHeader }));
  }
  return new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } });
}

/**
 * Convert rich TipTap JSON content to a .docx ArrayBuffer.
 */
export async function richToDocx(jsonContent: string, title?: string): Promise<Uint8Array> {
  let parsed: Node;
  try {
    parsed = JSON.parse(jsonContent);
  } catch {
    return textToDocx(jsonContent, title);
  }

  const children: Array<Paragraph | Table> = [];
  const numbering: NumberingConfig[] = [];

  if (parsed.content) {
    for (const node of parsed.content) {
      if (node.type === "paragraph") {
        children.push(new Paragraph({ children: buildInlineChildren(node.content) }));
      } else if (node.type === "heading") {
        const level = (node.attrs?.level as number) ?? 1;
        children.push(
          new Paragraph({
            heading: headingLevelFor(level),
            children: buildHeadingChildren(node.content),
          })
        );
      } else if (node.type === "bulletList" || node.type === "orderedList") {
        emitList(node, 0, children, numbering);
      } else if (node.type === "table") {
        children.push(buildTable(node));
      } else {
        // Fallback: empty paragraph
        children.push(new Paragraph({ children: [] }));
      }
    }
  }

  if (children.length === 0) {
    children.push(new Paragraph({ children: [] }));
  }

  const doc = new Document({
    title: title ?? "Untitled",
    ...(numbering.length > 0 ? { numbering: { config: numbering } } : {}),
    sections: [{ children }],
  });

  return Packer.toBuffer(doc) as Promise<Uint8Array>;
}

/**
 * Convert a .docx ArrayBuffer to plain text using mammoth.
 */
export async function docxToText(buffer: ArrayBuffer): Promise<string> {
  const mammoth = await import("mammoth");
  const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
  return htmlToPlainText(result.value);
}

/** Convert HTML to text in an inert document, so linked resources cannot load. */
export function htmlToPlainText(html: string): string {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  return parsed.body.innerText || parsed.body.textContent || "";
}
