import type { Tab } from "../types";

export interface WikiLinkMatch {
  raw: string;
  title: string;
  alias?: string;
  start: number;
  end: number;
}

export interface LinkableDocument {
  id: string;
  title: string;
  content: string;
}

export type BacklinksIndex = Map<string, string[]>;

const WIKI_LINK_RE = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;

let cachedBacklinksIndex: BacklinksIndex = new Map();
let cachedDocuments: LinkableDocument[] = [];

export function parseWikiLinks(text: string): WikiLinkMatch[] {
  const plain = extractText(text);
  const matches: WikiLinkMatch[] = [];

  WIKI_LINK_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = WIKI_LINK_RE.exec(plain)) !== null) {
    const title = match[1].trim();
    if (!title) continue;

    const alias = match[2]?.trim() || undefined;
    matches.push({
      raw: match[0],
      title,
      alias,
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  return matches;
}

export function parseWikilinks(text: string): string[] {
  return parseWikiLinks(text).map((link) => link.title);
}

export function buildBacklinksIndex(documents: LinkableDocument[]): BacklinksIndex {
  cachedDocuments = [...documents];

  const titleToId = new Map<string, string>();
  const index: BacklinksIndex = new Map();

  for (const doc of documents) {
    index.set(doc.id, []);
    const normalizedTitle = normalizeTitle(doc.title);
    if (!titleToId.has(normalizedTitle)) {
      titleToId.set(normalizedTitle, doc.id);
    }
  }

  for (const doc of documents) {
    const seenTargets = new Set<string>();
    for (const link of parseWikiLinks(doc.content)) {
      const targetId = titleToId.get(normalizeTitle(link.title));
      if (!targetId || targetId === doc.id || seenTargets.has(targetId)) continue;
      seenTargets.add(targetId);
      index.get(targetId)?.push(doc.id);
    }
  }

  cachedBacklinksIndex = index;
  return index;
}

export function buildBacklinkIndex(documents: LinkableDocument[]): BacklinksIndex {
  return buildBacklinksIndex(documents);
}

export function getBacklinks(docId: string): string[] {
  return [...(cachedBacklinksIndex.get(docId) ?? [])];
}

export function resolveWikiLinks(documents: LinkableDocument[]): Array<WikiLinkMatch & { sourceId: string; targetId: string | null }> {
  const titleToId = new Map<string, string>();
  for (const doc of documents) {
    const normalizedTitle = normalizeTitle(doc.title);
    if (!titleToId.has(normalizedTitle)) {
      titleToId.set(normalizedTitle, doc.id);
    }
  }

  return documents.flatMap((doc) =>
    parseWikiLinks(doc.content).map((link) => ({
      ...link,
      sourceId: doc.id,
      targetId: titleToId.get(normalizeTitle(link.title)) ?? null,
    }))
  );
}

export function resolveWikilink(name: string, tabs: Tab[]): Tab | null {
  const lower = normalizeTitle(name);
  return tabs.find((tab) => normalizeTitle(tab.title) === lower) ?? null;
}

export function getBacklinkDocuments(docId: string): LinkableDocument[] {
  const ids = new Set(getBacklinks(docId));
  return cachedDocuments.filter((doc) => ids.has(doc.id));
}

function normalizeTitle(title: string): string {
  return title.trim().toLowerCase();
}

function extractText(content: string): string {
  if (!content) return "";

  try {
    const doc = JSON.parse(content) as { content?: unknown[] };
    if (Array.isArray(doc.content)) {
      return walkNodes(doc.content);
    }
  } catch {
    // Treat as plain text.
  }

  return content;
}

function walkNodes(nodes: unknown[]): string {
  let result = "";

  for (const node of nodes) {
    const current = node as { type?: string; text?: string; content?: unknown[] };

    if (current.type === "hardBreak") {
      result += "\n";
    }

    if (typeof current.text === "string") {
      result += current.text;
    }

    if (Array.isArray(current.content)) {
      result += walkNodes(current.content);
      if (["paragraph", "heading", "blockquote", "listItem", "codeBlock"].includes(current.type ?? "")) {
        result += "\n";
      }
    }
  }

  return result;
}
