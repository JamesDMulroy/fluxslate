import { invoke } from "./safeTauri";
import { inlineClipImages } from "./clipImages";
import type { FluxSlateDocument } from "../types";

type Mark =
  | { type: "bold" }
  | { type: "italic" }
  | { type: "underline" }
  | { type: "strike" }
  | { type: "code" }
  | { type: "link"; attrs: { href: string } };

type TextNode = {
  type: "text";
  text: string;
  marks?: Mark[];
};

type HardBreakNode = {
  type: "hardBreak";
};

type InlineNode = TextNode | HardBreakNode;

type BlockNode =
  | { type: "paragraph"; content?: InlineNode[] }
  | { type: "heading"; attrs: { level: number }; content?: InlineNode[] }
  | { type: "bulletList"; content: { type: "listItem"; content: BlockNode[] }[] }
  | { type: "orderedList"; attrs?: { start?: number }; content: { type: "listItem"; content: BlockNode[] }[] }
  | { type: "blockquote"; content: BlockNode[] }
  | { type: "codeBlock"; attrs?: { language?: string | null }; content?: TextNode[] }
  | {
      type: "table";
      content: {
        type: "tableRow";
        content: Array<{
          type: "tableCell" | "tableHeader";
          content: BlockNode[];
        }>;
      }[];
    }
  | { type: "image"; attrs: { src: string; alt?: string; title?: string } }
  | { type: "horizontalRule" };

export interface ClippedWebMetadata {
  title: string;
  author?: string;
  date?: string;
  sourceUrl: string;
  siteName?: string;
  excerpt?: string;
  clippedAt: string;
}

export interface ClippedWebDocument extends Partial<FluxSlateDocument> {
  metadata: ClippedWebMetadata;
  content: {
    type: "doc";
    content: BlockNode[];
  };
  previewText: string;
}

export interface ClipResult {
  title: string;
  content: string;
  url: string;
  clippedAt: string;
}

const ARTICLE_SELECTORS = [
  "article",
  "main",
  "[role='main']",
  ".article",
  ".article-body",
  ".article-content",
  ".entry-content",
  ".post-content",
  ".story-body",
  ".story-content",
  "#article",
  "#content",
  ".content",
];

const STRIP_SELECTORS = [
  "script",
  "style",
  "noscript",
  "iframe",
  "svg",
  "canvas",
  "form",
  "button",
  "input",
  "textarea",
  "select",
  "nav",
  "header",
  "footer",
  "aside",
  "dialog",
  "template",
  "[role='navigation']",
  "[role='banner']",
  "[role='contentinfo']",
  "[role='complementary']",
  "[aria-hidden='true']",
  ".ad",
  ".ads",
  ".advert",
  ".advertisement",
  ".cookie",
  ".comments",
  ".newsletter",
  ".promo",
  ".related",
  ".share",
  ".sidebar",
  ".social",
  "#comments",
  "#cookie",
  "#newsletter",
  "#related",
  "#sidebar",
];

export async function clipWebPage(url: string): Promise<ClippedWebDocument> {
  const normalizedUrl = normalizeUrl(url);
  const html = await invoke<string>("fetch_url", { url: normalizedUrl });
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");

  resolveRelativeUrls(doc, normalizedUrl);
  stripNoise(doc);

  const metadata = extractMetadata(doc, normalizedUrl);
  const main = selectMainContent(doc);
  const content = {
    type: "doc" as const,
    content: normalizeBlocks(convertChildrenToBlocks(main)),
  };

  if (content.content.length === 0) {
    content.content.push({
      type: "paragraph",
      content: [{ type: "text", text: metadata.excerpt || "No article content could be extracted." }],
    });
  }

  return {
    fluxslate: 3,
    title: metadata.title,
    created: metadata.clippedAt,
    modified: metadata.clippedAt,
    format: "rich",
    contentType: "fluxslate",
    docMode: "note",
    metadata,
    content,
    previewText: extractPlainText(content.content).slice(0, 4000),
  };
}

export async function clipFromUrl(url: string): Promise<ClipResult> {
  const clipped = await clipWebPage(url);
  return {
    title: clipped.metadata.title,
    content: tiptapToMarkdown(clipped.content.content),
    url: clipped.metadata.sourceUrl,
    clippedAt: clipped.metadata.clippedAt,
  };
}

/**
 * Convert raw HTML (from clipboard paste or API) into a TipTap-compatible
 * JSON document.  Scripts and styles are stripped, and images are converted
 * to inline data-URIs so the content is fully self-contained.
 */
export async function clipFromHtml(
  html: string,
  sourceUrl?: string,
  options?: { allowRemoteImages?: boolean },
): Promise<ClippedWebDocument> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");

  if (sourceUrl) {
    resolveRelativeUrls(doc, sourceUrl);
  }

  stripNoise(doc);

  const metadata = extractMetadata(doc, sourceUrl ?? "clipboard");
  const main = selectMainContent(doc);

  // Convert images to data URIs before building blocks
  // PV1: remote images are fetched only for a document that allows them (https only).
  const inlinedImages = await inlineClipImages(main.innerHTML, { allowRemote: options?.allowRemoteImages === true });
  main.innerHTML = inlinedImages.html;

  const content = {
    type: "doc" as const,
    content: normalizeBlocks(convertChildrenToBlocks(main)),
  };

  if (content.content.length === 0) {
    content.content.push({
      type: "paragraph",
      content: [
        { type: "text", text: metadata.excerpt || "No content could be extracted." },
      ],
    });
  }

  return {
    fluxslate: 3,
    title: metadata.title,
    created: metadata.clippedAt,
    modified: metadata.clippedAt,
    format: "rich",
    contentType: "fluxslate",
    docMode: "note",
    metadata,
    content,
    previewText: extractPlainText(content.content).slice(0, 4000),
  };
}

/**
 * Return the TipTap JSON content from pasted HTML without any document
 * wrapper -- suitable for inserting directly into an existing editor via
 * `editor.commands.insertContent()`.
 */
export async function htmlToTiptapContent(
  html: string,
  sourceUrl?: string,
): Promise<{ type: "doc"; content: BlockNode[] }> {
  const clipped = await clipFromHtml(html, sourceUrl);
  return clipped.content;
}

function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) {
    throw new Error("A URL is required.");
  }
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function stripNoise(doc: Document): void {
  for (const selector of STRIP_SELECTORS) {
    doc.querySelectorAll(selector).forEach((node) => node.remove());
  }
}

function resolveRelativeUrls(doc: Document, baseUrl: string): void {
  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    return;
  }

  for (const el of Array.from(doc.querySelectorAll<HTMLElement>("[src],[href]"))) {
    const src = el.getAttribute("src");
    const href = el.getAttribute("href");

    if (src && !src.startsWith("data:")) {
      try {
        el.setAttribute("src", new URL(src, base).href);
      } catch {
        // Ignore invalid URLs.
      }
    }

    if (href && !href.startsWith("#") && !href.startsWith("mailto:") && !href.startsWith("tel:")) {
      try {
        el.setAttribute("href", new URL(href, base).href);
      } catch {
        // Ignore invalid URLs.
      }
    }
  }
}

function extractMetadata(doc: Document, sourceUrl: string): ClippedWebMetadata {
  const clippedAt = new Date().toISOString();
  const title =
    readMeta(doc, 'meta[property="og:title"]') ||
    readMeta(doc, 'meta[name="twitter:title"]') ||
    doc.querySelector("title")?.textContent?.trim() ||
    doc.querySelector("h1")?.textContent?.trim() ||
    "Untitled Clip";

  const author =
    readMeta(doc, 'meta[name="author"]') ||
    readMeta(doc, 'meta[property="article:author"]') ||
    doc.querySelector("[rel='author']")?.textContent?.trim() ||
    doc.querySelector('[itemprop="author"]')?.textContent?.trim() ||
    undefined;

  const date =
    readMeta(doc, 'meta[property="article:published_time"]') ||
    readMeta(doc, 'meta[name="publish_date"]') ||
    readMeta(doc, 'meta[name="date"]') ||
    doc.querySelector("time")?.getAttribute("datetime") ||
    undefined;

  const siteName =
    readMeta(doc, 'meta[property="og:site_name"]') ||
    readMeta(doc, 'meta[name="application-name"]') ||
    undefined;

  const excerpt =
    readMeta(doc, 'meta[property="og:description"]') ||
    readMeta(doc, 'meta[name="description"]') ||
    undefined;

  return {
    title: title.trim(),
    author: author?.trim(),
    date: date?.trim(),
    siteName: siteName?.trim(),
    excerpt: excerpt?.trim(),
    sourceUrl,
    clippedAt,
  };
}

function readMeta(doc: Document, selector: string): string | undefined {
  return doc.querySelector(selector)?.getAttribute("content")?.trim() || undefined;
}

function selectMainContent(doc: Document): HTMLElement {
  const explicitCandidates = ARTICLE_SELECTORS
    .map((selector) => doc.querySelector<HTMLElement>(selector))
    .filter((node): node is HTMLElement => Boolean(node));

  for (const candidate of explicitCandidates) {
    if (measureCandidate(candidate) > 250) {
      return candidate;
    }
  }

  const scored = Array.from(doc.querySelectorAll<HTMLElement>("article, main, section, div"))
    .map((node) => ({ node, score: measureCandidate(node) }))
    .filter((entry) => entry.score > 250)
    .sort((a, b) => b.score - a.score);

  return scored[0]?.node ?? doc.body;
}

function measureCandidate(node: HTMLElement): number {
  const text = node.textContent?.replace(/\s+/g, " ").trim() ?? "";
  const penalty = node.querySelectorAll("nav, aside, footer").length * 80;
  return text.length - penalty;
}

function convertChildrenToBlocks(parent: Element): BlockNode[] {
  const blocks: BlockNode[] = [];

  for (const child of Array.from(parent.childNodes)) {
    blocks.push(...convertNodeToBlocks(child));
  }

  return blocks;
}

function convertNodeToBlocks(node: Node): BlockNode[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = cleanText(node.textContent ?? "");
    return text ? [{ type: "paragraph", content: [{ type: "text", text }] }] : [];
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return [];
  }

  const element = node as HTMLElement;
  const tag = element.tagName.toLowerCase();

  switch (tag) {
    case "h1":
    case "h2":
    case "h3":
    case "h4":
    case "h5":
    case "h6":
      return [buildHeading(element, Number(tag.slice(1)))];
    case "p":
      return [buildParagraph(element)].filter(hasBlockContent);
    case "blockquote":
      return [buildBlockquote(element)].filter(hasBlockContent);
    case "ul":
      return [buildList(element, false)];
    case "ol":
      return [buildList(element, true)];
    case "pre":
      return [buildCodeBlock(element)];
    case "table":
      return [buildTable(element)].filter(hasBlockContent);
    case "img": {
      const image = buildImage(element);
      return image ? [image] : [];
    }
    case "hr":
      return [{ type: "horizontalRule" }];
    case "figure": {
      const image = element.querySelector("img");
      if (image) {
        const blocks: BlockNode[] = [];
        const imageBlock = buildImage(image);
        if (imageBlock) blocks.push(imageBlock);
        const caption = element.querySelector("figcaption");
        if (caption) {
          const paragraph = buildParagraph(caption);
          if (hasBlockContent(paragraph)) blocks.push(paragraph);
        }
        return blocks;
      }
      return convertChildrenToBlocks(element);
    }
    case "article":
    case "section":
    case "main":
    case "div":
    case "details":
      return convertChildrenToBlocks(element);
    default: {
      const inline = convertInlineChildren(element);
      if (inline.length > 0) {
        return [{ type: "paragraph", content: inline }];
      }
      return convertChildrenToBlocks(element);
    }
  }
}

function buildHeading(element: HTMLElement, level: number): BlockNode {
  return {
    type: "heading",
    attrs: { level: Math.max(1, Math.min(level, 6)) },
    content: convertInlineChildren(element),
  };
}

function buildParagraph(element: Element): BlockNode {
  return {
    type: "paragraph",
    content: convertInlineChildren(element),
  };
}

function buildBlockquote(element: Element): BlockNode {
  const content = normalizeBlocks(convertChildrenToBlocks(element));
  return {
    type: "blockquote",
    content: content.length > 0 ? content : [{ type: "paragraph", content: convertInlineChildren(element) }],
  };
}

function buildList(element: HTMLElement, ordered: boolean): BlockNode {
  const items = Array.from(element.children)
    .filter((child) => child.tagName.toLowerCase() === "li")
    .map((item) => ({
      type: "listItem" as const,
      content: normalizeListItem(convertChildrenToBlocks(item)),
    }));

  if (ordered) {
    const start = Number(element.getAttribute("start") || "1");
    return {
      type: "orderedList",
      attrs: Number.isFinite(start) && start > 1 ? { start } : undefined,
      content: items,
    };
  }

  return {
    type: "bulletList",
    content: items,
  };
}

function normalizeListItem(content: BlockNode[]): BlockNode[] {
  const normalized = normalizeBlocks(content);
  return normalized.length > 0 ? normalized : [{ type: "paragraph", content: [] }];
}

function buildCodeBlock(element: HTMLElement): BlockNode {
  const code = element.querySelector("code");
  const className = code?.getAttribute("class") || element.getAttribute("class") || "";
  const languageMatch = className.match(/language-([\w-]+)/i);
  const text = (code?.textContent ?? element.textContent ?? "").replace(/\n+$/, "");

  return {
    type: "codeBlock",
    attrs: { language: languageMatch?.[1] ?? null },
    content: text ? [{ type: "text", text }] : [],
  };
}

function buildTable(element: HTMLElement): BlockNode {
  const rows = Array.from(element.querySelectorAll(":scope > thead > tr, :scope > tbody > tr, :scope > tr"));
  const fallbackRows = rows.length > 0 ? rows : Array.from(element.querySelectorAll("tr"));

  return {
    type: "table",
    content: fallbackRows
      .map((row) => ({
        type: "tableRow" as const,
        content: Array.from(row.children)
          .filter((cell) => ["td", "th"].includes(cell.tagName.toLowerCase()))
          .map((cell) => ({
            type: cell.tagName.toLowerCase() === "th" ? "tableHeader" as const : "tableCell" as const,
            content: normalizeListItem(convertChildrenToBlocks(cell)),
          })),
      }))
      .filter((row) => row.content.length > 0),
  };
}

function buildImage(element: Element): BlockNode | null {
  const src = element.getAttribute("src")?.trim();
  if (!src) return null;

  return {
    type: "image",
    attrs: {
      src,
      alt: element.getAttribute("alt")?.trim() || undefined,
      title: element.getAttribute("title")?.trim() || undefined,
    },
  };
}

function convertInlineChildren(parent: Element, marks: Mark[] = []): InlineNode[] {
  const nodes: InlineNode[] = [];

  for (const child of Array.from(parent.childNodes)) {
    nodes.push(...convertInlineNode(child, marks));
  }

  return mergeTextNodes(nodes);
}

function convertInlineNode(node: Node, marks: Mark[] = []): InlineNode[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = cleanText(node.textContent ?? "");
    if (!text) return [];
    return [{ type: "text", text, marks: marks.length > 0 ? [...marks] : undefined }];
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return [];
  }

  const element = node as HTMLElement;
  const tag = element.tagName.toLowerCase();

  if (tag === "br") {
    return [{ type: "hardBreak" }];
  }

  if (tag === "img") {
    const alt = element.getAttribute("alt")?.trim();
    return alt ? [{ type: "text", text: alt, marks: marks.length > 0 ? [...marks] : undefined }] : [];
  }

  const nextMarks = applyMark(tag, element, marks);
  return convertInlineChildren(element, nextMarks);
}

function applyMark(tag: string, element: HTMLElement, marks: Mark[]): Mark[] {
  const next = [...marks];

  switch (tag) {
    case "strong":
    case "b":
      next.push({ type: "bold" });
      break;
    case "em":
    case "i":
      next.push({ type: "italic" });
      break;
    case "u":
      next.push({ type: "underline" });
      break;
    case "s":
    case "strike":
    case "del":
      next.push({ type: "strike" });
      break;
    case "code":
      next.push({ type: "code" });
      break;
    case "a": {
      const href = element.getAttribute("href")?.trim();
      if (href) {
        next.push({ type: "link", attrs: { href } });
      }
      break;
    }
  }

  return dedupeMarks(next);
}

function dedupeMarks(marks: Mark[]): Mark[] {
  const seen = new Set<string>();
  return marks.filter((mark) => {
    const key = mark.type === "link" ? `${mark.type}:${mark.attrs.href}` : mark.type;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function mergeTextNodes(nodes: InlineNode[]): InlineNode[] {
  const merged: InlineNode[] = [];

  for (const node of nodes) {
    const last = merged[merged.length - 1];
    if (
      node.type === "text" &&
      last?.type === "text" &&
      JSON.stringify(last.marks ?? []) === JSON.stringify(node.marks ?? [])
    ) {
      last.text += node.text;
      continue;
    }
    merged.push(node);
  }

  return merged;
}

function cleanText(text: string): string {
  return text.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

function normalizeBlocks(blocks: BlockNode[]): BlockNode[] {
  return blocks.filter(hasBlockContent);
}

function hasBlockContent(block: BlockNode): boolean {
  switch (block.type) {
    case "paragraph":
    case "heading":
      return (block.content?.some((node) => node.type !== "text" || node.text.trim().length > 0) ?? false);
    case "blockquote":
      return block.content.length > 0;
    case "bulletList":
    case "orderedList":
      return block.content.length > 0;
    case "table":
      return block.content.length > 0;
    case "codeBlock":
      return (block.content?.[0]?.text.trim().length ?? 0) > 0;
    case "image":
    case "horizontalRule":
      return true;
  }
}

function extractPlainText(blocks: BlockNode[]): string {
  const lines: string[] = [];

  for (const block of blocks) {
    switch (block.type) {
      case "paragraph":
      case "heading":
        lines.push((block.content ?? []).map((node) => (node.type === "text" ? node.text : "\n")).join(""));
        break;
      case "blockquote":
        lines.push(extractPlainText(block.content));
        break;
      case "bulletList":
      case "orderedList":
        for (const item of block.content) lines.push(extractPlainText(item.content));
        break;
      case "codeBlock":
        lines.push(block.content?.[0]?.text ?? "");
        break;
      case "table":
        for (const row of block.content) {
          lines.push(
            row.content
              .map((cell) => extractPlainText(cell.content))
              .join(" | ")
          );
        }
        break;
    }
  }

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function tiptapToMarkdown(blocks: BlockNode[]): string {
  const lines: string[] = [];

  for (const block of blocks) {
    switch (block.type) {
      case "heading":
        lines.push(`${"#".repeat(block.attrs.level)} ${inlineToMarkdown(block.content ?? [])}`);
        lines.push("");
        break;
      case "paragraph":
        lines.push(inlineToMarkdown(block.content ?? []));
        lines.push("");
        break;
      case "blockquote":
        lines.push(
          extractPlainText(block.content)
            .split("\n")
            .filter(Boolean)
            .map((line) => `> ${line}`)
            .join("\n")
        );
        lines.push("");
        break;
      case "bulletList":
        for (const item of block.content) lines.push(`- ${extractPlainText(item.content)}`);
        lines.push("");
        break;
      case "orderedList":
        block.content.forEach((item, index) => {
          lines.push(`${index + 1}. ${extractPlainText(item.content)}`);
        });
        lines.push("");
        break;
      case "codeBlock":
        lines.push("```");
        lines.push(block.content?.[0]?.text ?? "");
        lines.push("```");
        lines.push("");
        break;
      case "image":
        lines.push(`![${block.attrs.alt ?? ""}](${block.attrs.src})`);
        lines.push("");
        break;
      case "table":
        block.content.forEach((row, index) => {
          const cells = row.content.map((cell) => extractPlainText(cell.content).replace(/[\\|]/g, "\\$&"));
          lines.push(`| ${cells.join(" | ")} |`);
          if (index === 0) lines.push(`| ${cells.map(() => "---").join(" | ")} |`);
        });
        lines.push("");
        break;
      case "horizontalRule":
        lines.push("---");
        lines.push("");
        break;
    }
  }

  return lines.join("\n").trim();
}

function inlineToMarkdown(nodes: InlineNode[]): string {
  return nodes
    .map((node) => {
      if (node.type === "hardBreak") return "\n";
      let text = node.text;
      for (const mark of node.marks ?? []) {
        switch (mark.type) {
          case "bold":
            text = `**${text}**`;
            break;
          case "italic":
            text = `*${text}*`;
            break;
          case "underline":
            break;
          case "strike":
            text = `~~${text}~~`;
            break;
          case "code":
            text = `\`${text}\``;
            break;
          case "link":
            text = `[${text}](${mark.attrs.href})`;
            break;
        }
      }
      return text;
    })
    .join("");
}

// ── URL De-duplication ──

const CLIPPED_URLS_KEY = "fluxslate:clipped-urls";

/** Get the set of previously clipped canonical URLs */
function getClippedUrls(): Set<string> {
  try {
    const raw = localStorage.getItem(CLIPPED_URLS_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

/** Canonicalize a URL (strip fragment, trailing slash, www prefix) */
function canonicalizeUrl(url: string): string {
  try {
    const u = new URL(url);
    u.hash = "";
    let host = u.hostname.replace(/^www\./, "");
    let path = u.pathname.replace(/\/+$/, "");
    return `${u.protocol}//${host}${path}${u.search}`;
  } catch {
    return url.trim().toLowerCase();
  }
}

/** Check if a URL has already been clipped */
export function isAlreadyClipped(url: string): boolean {
  return getClippedUrls().has(canonicalizeUrl(url));
}

/** Record a URL as clipped */
export function markClipped(url: string): void {
  const urls = getClippedUrls();
  urls.add(canonicalizeUrl(url));
  // Keep max 500 entries
  const arr = [...urls];
  if (arr.length > 500) arr.splice(0, arr.length - 500);
  localStorage.setItem(CLIPPED_URLS_KEY, JSON.stringify(arr));
}

/** Get count of clipped URLs */
export function clippedUrlCount(): number {
  return getClippedUrls().size;
}
