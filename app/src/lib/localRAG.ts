/**
 * LocalRAG -- In-memory TF-IDF retrieval-augmented generation for FluxSlate.
 *
 * Indexes all open tabs, computes TF-IDF vectors, and retrieves the most
 * relevant content chunks from other tabs to inject as context into AI queries.
 * Zero external dependencies -- pure TypeScript implementation.
 */

import type { Tab } from "../types";

// ── Types ────────────────────────────────────────────────────────────

export interface RAGChunk {
  tabId: string;
  tabTitle: string;
  text: string;
  score: number;
}

export interface RAGIndex {
  /** Tab ID -> array of text chunks */
  chunks: Map<string, string[]>;
  /** Tab ID -> tab title */
  titles: Map<string, string>;
  /** Term -> document frequency (number of chunks containing term) */
  df: Map<string, number>;
  /** Total number of chunks across all tabs */
  totalChunks: number;
  /** Fingerprint for cache invalidation */
  fingerprint: string;
}

export interface RAGQueryResult {
  /** Ranked chunks with scores, best first */
  chunks: RAGChunk[];
  /** Formatted context string ready for prompt injection */
  contextBlock: string;
}

// ── Text extraction ──────────────────────────────────────────────────

/** Extract plain text from tab content (handles TipTap JSON for rich tabs) */
function extractPlainText(content: string, isRich: boolean): string {
  if (!content) return "";
  if (!isRich) return content;
  try {
    const json = JSON.parse(content);
    return extractFromNode(json);
  } catch {
    // Fallback: strip HTML-like tags
    return content.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ");
  }
}

function extractFromNode(node: { text?: string; content?: unknown[] }): string {
  if (node.text) return node.text;
  if (node.content) {
    return node.content
      .map((c) => extractFromNode(c as { text?: string; content?: unknown[] }))
      .join(" ");
  }
  return "";
}

// ── Tokenization ─────────────────────────────────────────────────────

/** Common English stop words to filter out of TF-IDF */
const STOP_WORDS = new Set([
  "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for",
  "of", "with", "by", "is", "am", "are", "was", "were", "be", "been",
  "being", "have", "has", "had", "do", "does", "did", "will", "would",
  "could", "should", "may", "might", "shall", "can", "need", "must",
  "that", "which", "who", "whom", "this", "these", "those", "it", "its",
  "i", "me", "my", "we", "us", "our", "you", "your", "he", "him", "his",
  "she", "her", "they", "them", "their", "what", "where", "when", "how",
  "not", "no", "nor", "if", "then", "than", "so", "as", "up", "out",
  "about", "into", "from", "just", "also", "more", "very", "too", "all",
  "each", "every", "both", "few", "many", "some", "any", "most", "other",
  "such", "only", "own", "same", "here", "there", "now",
]);

/** Tokenize text into normalized terms, filtering stop words and short tokens */
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP_WORDS.has(t));
}

// ── Chunking ─────────────────────────────────────────────────────────

const CHUNK_SIZE = 300;    // target words per chunk
const CHUNK_OVERLAP = 50;  // overlap words for context continuity

/** Split text into overlapping chunks of approximately CHUNK_SIZE words */
function chunkText(text: string): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= CHUNK_SIZE) {
    const single = words.join(" ").trim();
    return single ? [single] : [];
  }

  const chunks: string[] = [];
  let start = 0;
  while (start < words.length) {
    const end = Math.min(start + CHUNK_SIZE, words.length);
    const chunk = words.slice(start, end).join(" ").trim();
    if (chunk) chunks.push(chunk);
    start += CHUNK_SIZE - CHUNK_OVERLAP;
  }
  return chunks;
}

// ── TF-IDF computation ───────────────────────────────────────────────

/** Compute term frequency for a chunk: count of each term / total terms */
function computeTF(tokens: string[]): Map<string, number> {
  const freq = new Map<string, number>();
  for (const t of tokens) {
    freq.set(t, (freq.get(t) ?? 0) + 1);
  }
  const total = tokens.length || 1;
  const tf = new Map<string, number>();
  for (const [term, count] of freq) {
    tf.set(term, count / total);
  }
  return tf;
}

/** Compute smoothed IDF for a term: log((totalChunks + 1) / (1 + df)) */
function computeIDF(totalChunks: number, df: number): number {
  return Math.log((totalChunks + 1) / (1 + df));
}

/**
 * Score a chunk against a query using TF-IDF cosine-like similarity.
 * Returns a relevance score >= 0.
 */
function scoreChunk(
  queryTokens: string[],
  chunkText: string,
  df: Map<string, number>,
  totalChunks: number,
): number {
  const chunkTokens = tokenize(chunkText);
  if (chunkTokens.length === 0) return 0;

  const chunkTF = computeTF(chunkTokens);
  const queryTF = computeTF(queryTokens);

  // Dot product of query TF-IDF and chunk TF-IDF vectors
  let dotProduct = 0;
  let queryMag = 0;
  let chunkMag = 0;

  // Gather all unique terms from both query and chunk
  const allTerms = new Set([...queryTF.keys(), ...chunkTF.keys()]);

  for (const term of allTerms) {
    const idf = computeIDF(totalChunks, df.get(term) ?? 0);
    const qVal = (queryTF.get(term) ?? 0) * idf;
    const cVal = (chunkTF.get(term) ?? 0) * idf;
    dotProduct += qVal * cVal;
    queryMag += qVal * qVal;
    chunkMag += cVal * cVal;
  }

  const magnitude = Math.sqrt(queryMag) * Math.sqrt(chunkMag);
  return magnitude > 0 ? dotProduct / magnitude : 0;
}

// ── Index management ─────────────────────────────────────────────────

/** Build a fingerprint from tabs for cache invalidation */
function buildFingerprint(tabs: Tab[]): string {
  return tabs
    .map((t) => `${t.id}:${t.content.length}:${t.title}`)
    .join("|");
}

let _cachedIndex: RAGIndex | null = null;

/**
 * Build or return cached RAG index from all open tabs.
 * Re-indexes only when tab contents change.
 */
export function buildIndex(tabs: Tab[]): RAGIndex {
  const fingerprint = buildFingerprint(tabs);
  if (_cachedIndex && _cachedIndex.fingerprint === fingerprint) {
    return _cachedIndex;
  }

  const chunks = new Map<string, string[]>();
  const titles = new Map<string, string>();
  const df = new Map<string, number>();
  let totalChunks = 0;

  for (const tab of tabs) {
    const isRich = tab.language === "fluxslate";
    const plainText = extractPlainText(tab.content, isRich);
    const tabChunks = chunkText(plainText);

    chunks.set(tab.id, tabChunks);
    titles.set(tab.id, tab.title);
    totalChunks += tabChunks.length;

    // Track document frequency: count chunks containing each term
    for (const chunk of tabChunks) {
      const uniqueTerms = new Set(tokenize(chunk));
      for (const term of uniqueTerms) {
        df.set(term, (df.get(term) ?? 0) + 1);
      }
    }
  }

  _cachedIndex = { chunks, titles, df, totalChunks, fingerprint };
  return _cachedIndex;
}

/** Clear the cached index (call when tabs are closed or major changes happen) */
export function clearIndex(): void {
  _cachedIndex = null;
}

// ── Query ────────────────────────────────────────────────────────────

/**
 * Query the RAG index for chunks relevant to the given text.
 *
 * @param query - The user's query or selected text
 * @param tabs - All open tabs (used to build/refresh the index)
 * @param excludeTabId - Tab ID to exclude from results (typically the active tab)
 * @param maxChunks - Maximum number of chunks to return (default 5)
 * @param minScore - Minimum relevance score threshold (default 0.05)
 */
export function queryRAG(
  query: string,
  tabs: Tab[],
  excludeTabId?: string,
  maxChunks = 5,
  minScore = 0.05,
): RAGQueryResult {
  if (!query.trim() || tabs.length === 0) {
    return { chunks: [], contextBlock: "" };
  }

  const index = buildIndex(tabs);
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0) {
    return { chunks: [], contextBlock: "" };
  }

  const scored: RAGChunk[] = [];

  for (const [tabId, tabChunks] of index.chunks) {
    if (tabId === excludeTabId) continue;
    const tabTitle = index.titles.get(tabId) ?? "Untitled";

    for (const chunk of tabChunks) {
      const score = scoreChunk(queryTokens, chunk, index.df, index.totalChunks);
      if (score >= minScore) {
        scored.push({ tabId, tabTitle, text: chunk, score });
      }
    }
  }

  // Sort by score descending, take top N
  scored.sort((a, b) => b.score - a.score);
  const topChunks = scored.slice(0, maxChunks);

  // Build formatted context block for prompt injection
  const contextBlock = formatContextBlock(topChunks);

  return { chunks: topChunks, contextBlock };
}

// ── Context formatting ───────────────────────────────────────────────

/** Max characters for the combined context block to avoid blowing up token limits */
const MAX_CONTEXT_CHARS = 4000;

/**
 * Format retrieved chunks into a context block suitable for AI prompt injection.
 */
function formatContextBlock(chunks: RAGChunk[]): string {
  if (chunks.length === 0) return "";

  const lines: string[] = [
    "--- Relevant content from other open documents ---",
  ];

  let charCount = lines[0].length;

  for (const chunk of chunks) {
    const header = `\n[From "${chunk.tabTitle}" (relevance: ${(chunk.score * 100).toFixed(0)}%)]`;
    const entry = `${header}\n${chunk.text}\n`;

    if (charCount + entry.length > MAX_CONTEXT_CHARS) {
      // Truncate remaining text to fit budget
      const remaining = MAX_CONTEXT_CHARS - charCount - header.length - 10;
      if (remaining > 100) {
        lines.push(`${header}\n${chunk.text.slice(0, remaining)}...`);
      }
      break;
    }

    lines.push(entry);
    charCount += entry.length;
  }

  lines.push("--- End of context ---");
  return lines.join("");
}

// ── Prompt augmentation ──────────────────────────────────────────────

/**
 * Augment an AI prompt with RAG context from open tabs.
 * This is the primary integration point -- call this before sending to the AI.
 *
 * @param prompt - The original user prompt
 * @param tabs - All open tabs
 * @param activeTabId - The currently active tab (excluded from retrieval)
 * @param maxChunks - Max context chunks to include
 * @returns The augmented prompt with relevant context prepended
 */
export function augmentPromptWithRAG(
  prompt: string,
  tabs: Tab[],
  activeTabId?: string,
  maxChunks = 5,
): { augmentedPrompt: string; ragResult: RAGQueryResult } {
  const ragResult = queryRAG(prompt, tabs, activeTabId ?? undefined, maxChunks);

  if (!ragResult.contextBlock) {
    return { augmentedPrompt: prompt, ragResult };
  }

  const augmentedPrompt =
    `${ragResult.contextBlock}\n\n` +
    `Use the above context from the user's other open documents if it is relevant to the request. ` +
    `Do not mention that you received this context unless the user explicitly asks about other documents.\n\n` +
    prompt;

  return { augmentedPrompt, ragResult };
}

// ── Utility: search across tabs ──────────────────────────────────────

/**
 * Full-text search across all open tabs using TF-IDF ranking.
 * Returns matching chunks with relevance scores.
 */
export function searchTabs(
  query: string,
  tabs: Tab[],
  maxResults = 10,
): RAGChunk[] {
  const result = queryRAG(query, tabs, undefined, maxResults, 0.01);
  return result.chunks;
}

export function findRelevantChunks(
  query: string,
  tabs: Tab[],
  maxResults = 6,
): RAGChunk[] {
  return queryRAG(query, tabs, undefined, maxResults, 0.03).chunks;
}

export function relatedFromTabs(
  content: string,
  tabs: Tab[],
  maxResults = 10,
): RAGChunk[] {
  return queryRAG(content, tabs, undefined, maxResults, 0.02).chunks;
}
