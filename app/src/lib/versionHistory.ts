/**
 * Version History Engine
 *
 * Auto-save snapshots at configurable intervals, manual checkpoints,
 * line-by-line diff, version restore, compare, IndexedDB persistence,
 * branch-from-version, export, and auto-prune.
 */

// ── Types ──

export interface DocumentVersion {
  id: string;
  documentId: string;
  timestamp: number;
  name: string;
  content: string;
  wordCount: number;
  charCount: number;
  diff: { added: number; removed: number; changed: number };
  description?: string;
  isAutoSave: boolean;
  parentId: string | null;
}

export interface DiffLine {
  type: "same" | "add" | "remove";
  lineNumber: number;
  content: string;
}

export interface DiffResult {
  lines: DiffLine[];
  addedCount: number;
  removedCount: number;
  unchangedCount: number;
}

export interface VersionHistoryConfig {
  maxVersions: number;
  autoSaveIntervalMs: number;
  minChangeThreshold: number;
}

export const DEFAULT_VERSION_CONFIG: VersionHistoryConfig = {
  maxVersions: 100,
  autoSaveIntervalMs: 5 * 60 * 1000,
  minChangeThreshold: 10,
};

// ── IndexedDB Storage ──

const DB_NAME = "fluxslate-versions";
const DB_VERSION = 1;
const STORE_NAME = "versions";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("documentId", "documentId", { unique: false });
        store.createIndex("timestamp", "timestamp", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAll(documentId: string): Promise<DocumentVersion[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const index = store.index("documentId");
    const req = index.getAll(documentId);
    req.onsuccess = () => resolve(req.result as DocumentVersion[]);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(version: DocumentVersion): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(version);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function idbDelete(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function idbDeleteMany(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    for (const id of ids) store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ── Version History Class ──

export class VersionHistory {
  private cache = new Map<string, DocumentVersion[]>();
  private config: VersionHistoryConfig;
  private autoSaveTimers = new Map<string, ReturnType<typeof setInterval>>();
  private lastAutoSaveContent = new Map<string, string>();

  constructor(config?: Partial<VersionHistoryConfig>) {
    this.config = { ...DEFAULT_VERSION_CONFIG, ...config };
  }

  /** Load all versions for a document from IndexedDB */
  async loadVersions(documentId: string): Promise<DocumentVersion[]> {
    const versions = await idbGetAll(documentId);
    versions.sort((a, b) => b.timestamp - a.timestamp);
    this.cache.set(documentId, versions);
    return versions;
  }

  /** Get cached versions (call loadVersions first) */
  getVersions(documentId: string): DocumentVersion[] {
    return this.cache.get(documentId) ?? [];
  }

  /** Save a new version */
  async addVersion(
    documentId: string,
    content: string,
    options?: { name?: string; description?: string; isAutoSave?: boolean }
  ): Promise<DocumentVersion> {
    const versions = await this.loadVersions(documentId);
    const prev = versions[0];

    const textContent = extractPlainText(content);
    const wordCount = countWords(textContent);
    const charCount = textContent.length;
    const diff = prev
      ? computeChangeSummary(extractPlainText(prev.content), textContent)
      : { added: wordCount, removed: 0, changed: 0 };

    const version: DocumentVersion = {
      id: `ver-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      documentId,
      timestamp: Date.now(),
      name: options?.name ?? (options?.isAutoSave ? "Auto-save" : `Version ${versions.length + 1}`),
      content,
      wordCount,
      charCount,
      diff,
      description: options?.description,
      isAutoSave: options?.isAutoSave ?? false,
      parentId: prev?.id ?? null,
    };

    await idbPut(version);

    // Update cache
    const updated = [version, ...versions];
    this.cache.set(documentId, updated);

    // Auto-prune if over limit
    await this.prune(documentId);

    return version;
  }

  /** Create a manual checkpoint with name and description */
  async createCheckpoint(
    documentId: string,
    content: string,
    name: string,
    description?: string
  ): Promise<DocumentVersion> {
    return this.addVersion(documentId, content, { name, description, isAutoSave: false });
  }

  /** Get a specific version by ID */
  getVersion(documentId: string, versionId: string): DocumentVersion | undefined {
    const versions = this.getVersions(documentId);
    return versions.find((v) => v.id === versionId);
  }

  /** Get content for restoring to a version */
  restoreContent(documentId: string, versionId: string): string | null {
    const version = this.getVersion(documentId, versionId);
    return version?.content ?? null;
  }

  /** Compare any two versions (returns diff lines for side-by-side view) */
  compareVersions(documentId: string, id1: string, id2: string): DiffResult | null {
    const v1 = this.getVersion(documentId, id1);
    const v2 = this.getVersion(documentId, id2);
    if (!v1 || !v2) return null;
    return computeDiff(
      extractTextLines(v1.content),
      extractTextLines(v2.content)
    );
  }

  /** Delete a specific version */
  async deleteVersion(documentId: string, versionId: string): Promise<void> {
    await idbDelete(versionId);
    const versions = this.cache.get(documentId) ?? [];
    this.cache.set(documentId, versions.filter((v) => v.id !== versionId));
  }

  /** Rename / label a version */
  async labelVersion(documentId: string, versionId: string, name: string): Promise<void> {
    const version = this.getVersion(documentId, versionId);
    if (!version) return;
    version.name = name;
    await idbPut(version);
  }

  /** Clear all versions for a document */
  async clearVersions(documentId: string): Promise<void> {
    const versions = this.getVersions(documentId);
    await idbDeleteMany(versions.map((v) => v.id));
    this.cache.set(documentId, []);
  }

  /** Auto-prune: keep only the last maxVersions, removing oldest auto-saves first */
  private async prune(documentId: string): Promise<void> {
    const versions = this.cache.get(documentId) ?? [];
    if (versions.length <= this.config.maxVersions) return;

    const excess = versions.length - this.config.maxVersions;
    // Sort by timestamp ascending (oldest first) and prefer deleting auto-saves
    const sorted = [...versions].sort((a, b) => a.timestamp - b.timestamp);
    const autoSaves = sorted.filter((v) => v.isAutoSave);
    const toDelete: string[] = [];

    // Remove oldest auto-saves first
    for (const v of autoSaves) {
      if (toDelete.length >= excess) break;
      toDelete.push(v.id);
    }
    // If still need more, remove oldest manual versions
    if (toDelete.length < excess) {
      for (const v of sorted) {
        if (toDelete.length >= excess) break;
        if (!toDelete.includes(v.id)) toDelete.push(v.id);
      }
    }

    await idbDeleteMany(toDelete);
    const deleteSet = new Set(toDelete);
    this.cache.set(documentId, versions.filter((v) => !deleteSet.has(v.id)));
  }

  /** Export a version as a JSON file (returns content string) */
  exportVersion(documentId: string, versionId: string): string | null {
    const version = this.getVersion(documentId, versionId);
    if (!version) return null;
    return version.content;
  }

  /** Branch from a version: creates a new document ID and copies the version content */
  async branchFromVersion(
    documentId: string,
    versionId: string,
    newDocumentId: string
  ): Promise<DocumentVersion | null> {
    const version = this.getVersion(documentId, versionId);
    if (!version) return null;

    return this.addVersion(newDocumentId, version.content, {
      name: `Branched from "${version.name}"`,
      description: `Forked from document version ${versionId}`,
      isAutoSave: false,
    });
  }

  /** Start auto-save timer for a document */
  startAutoSave(documentId: string, getContent: () => string): void {
    this.stopAutoSave(documentId);
    this.lastAutoSaveContent.set(documentId, getContent());

    const timer = setInterval(async () => {
      const content = getContent();
      const lastContent = this.lastAutoSaveContent.get(documentId);

      // Only save if content changed meaningfully
      if (content === lastContent) return;
      if (Math.abs(content.length - (lastContent?.length ?? 0)) < this.config.minChangeThreshold) return;

      this.lastAutoSaveContent.set(documentId, content);
      await this.addVersion(documentId, content, { isAutoSave: true });
    }, this.config.autoSaveIntervalMs);

    this.autoSaveTimers.set(documentId, timer);
  }

  /** Stop auto-save timer for a document */
  stopAutoSave(documentId: string): void {
    const timer = this.autoSaveTimers.get(documentId);
    if (timer) {
      clearInterval(timer);
      this.autoSaveTimers.delete(documentId);
    }
  }

  /** Check if auto-save is running for a document */
  isAutoSaveRunning(documentId: string): boolean {
    return this.autoSaveTimers.has(documentId);
  }

  /** Get the next auto-save time (ms from now) */
  getAutoSaveIntervalMs(): number {
    return this.config.autoSaveIntervalMs;
  }

  /** Update config */
  updateConfig(patch: Partial<VersionHistoryConfig>): void {
    Object.assign(this.config, patch);
  }
}

// ── Diff Algorithm (LCS-based) ──

export function computeDiff(oldLines: string[], newLines: string[]): DiffResult {
  const m = oldLines.length;
  const n = newLines.length;

  // For very large files, use a simpler approach
  if (m * n > 1_000_000) {
    return simpleDiff(oldLines, newLines);
  }

  const dp: number[][] = [];
  for (let i = 0; i <= m; i++) {
    dp[i] = new Array(n + 1).fill(0);
  }

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (oldLines[i - 1] === newLines[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  // Backtrack to produce diff
  const temp: DiffLine[] = [];
  let i = m;
  let j = n;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
      temp.push({ type: "same", lineNumber: i, content: oldLines[i - 1] });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      temp.push({ type: "add", lineNumber: j, content: newLines[j - 1] });
      j--;
    } else {
      temp.push({ type: "remove", lineNumber: i, content: oldLines[i - 1] });
      i--;
    }
  }

  // Reverse since we built it backwards
  const lines: DiffLine[] = [];
  for (let k = temp.length - 1; k >= 0; k--) {
    lines.push(temp[k]);
  }

  let addedCount = 0;
  let removedCount = 0;
  let unchangedCount = 0;
  for (const line of lines) {
    if (line.type === "add") addedCount++;
    else if (line.type === "remove") removedCount++;
    else unchangedCount++;
  }

  return { lines, addedCount, removedCount, unchangedCount };
}

function simpleDiff(oldLines: string[], newLines: string[]): DiffResult {
  const lines: DiffLine[] = [];
  const maxLen = Math.max(oldLines.length, newLines.length);
  let addedCount = 0;
  let removedCount = 0;
  let unchangedCount = 0;

  for (let i = 0; i < maxLen; i++) {
    const o = oldLines[i];
    const n = newLines[i];
    if (o === n) {
      lines.push({ type: "same", lineNumber: i + 1, content: o ?? "" });
      unchangedCount++;
    } else {
      if (o !== undefined) {
        lines.push({ type: "remove", lineNumber: i + 1, content: o });
        removedCount++;
      }
      if (n !== undefined) {
        lines.push({ type: "add", lineNumber: i + 1, content: n });
        addedCount++;
      }
    }
  }

  return { lines, addedCount, removedCount, unchangedCount };
}

// ── Helpers ──

function computeChangeSummary(
  oldText: string,
  newText: string
): { added: number; removed: number; changed: number } {
  const oldWords = oldText.split(/\s+/).filter(Boolean);
  const newWords = newText.split(/\s+/).filter(Boolean);
  const oldSet = new Set(oldWords);
  const newSet = new Set(newWords);

  let added = 0;
  let removed = 0;
  for (const w of newWords) {
    if (!oldSet.has(w)) added++;
  }
  for (const w of oldWords) {
    if (!newSet.has(w)) removed++;
  }

  return { added, removed, changed: Math.min(added, removed) };
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function extractPlainText(content: string): string {
  try {
    const doc = JSON.parse(content);
    if (doc?.content && Array.isArray(doc.content)) {
      return walkTextNodes(doc.content);
    }
  } catch {
    // Not JSON — plain text
  }
  return content;
}

function walkTextNodes(nodes: unknown[]): string {
  let result = "";
  for (const node of nodes) {
    const n = node as { text?: string; content?: unknown[] };
    if (n.text) result += n.text + " ";
    if (n.content) result += walkTextNodes(n.content);
  }
  return result;
}

export function extractTextLines(content: string): string[] {
  return extractPlainText(content).split("\n");
}

export function generateChangeSummary(version: DocumentVersion): string {
  const parts: string[] = [];
  if (version.diff.added > 0) parts.push(`+${version.diff.added}`);
  if (version.diff.removed > 0) parts.push(`-${version.diff.removed}`);
  if (parts.length === 0) return "No changes";
  return parts.join(", ") + " words";
}

// ── Unified Diff Output ──

/**
 * Generate unified diff format string from a DiffResult.
 * Standard patch format: --- old / +++ new with @@ hunks.
 */
export function toUnifiedDiff(
  diff: DiffResult,
  oldLabel = "a",
  newLabel = "b",
  contextLines = 3,
): string {
  const output: string[] = [];
  output.push(`--- ${oldLabel}`);
  output.push(`+++ ${newLabel}`);

  // Group diff lines into hunks with context
  const lines = diff.lines;
  let i = 0;
  while (i < lines.length) {
    // Skip unchanged lines until we find a change
    if (lines[i].type === "same") { i++; continue; }

    // Found a change — determine hunk boundaries
    const hunkStart = Math.max(0, i - contextLines);
    let hunkEnd = i;
    // Extend hunk to include all nearby changes
    while (hunkEnd < lines.length) {
      if (lines[hunkEnd].type !== "same") {
        hunkEnd++;
        continue;
      }
      // Check if there's another change within context range
      let nextChange = hunkEnd;
      while (nextChange < lines.length && nextChange - hunkEnd < contextLines * 2 && lines[nextChange].type === "same") {
        nextChange++;
      }
      if (nextChange < lines.length && lines[nextChange].type !== "same") {
        hunkEnd = nextChange + 1;
      } else {
        hunkEnd = Math.min(lines.length, hunkEnd + contextLines);
        break;
      }
    }

    // Count old/new lines in hunk
    let oldCount = 0, newCount = 0;
    const hunkLines: string[] = [];
    for (let j = hunkStart; j < hunkEnd; j++) {
      const line = lines[j];
      if (line.type === "same") {
        hunkLines.push(` ${line.content}`);
        oldCount++; newCount++;
      } else if (line.type === "remove") {
        hunkLines.push(`-${line.content}`);
        oldCount++;
      } else if (line.type === "add") {
        hunkLines.push(`+${line.content}`);
        newCount++;
      }
    }

    const oldStart = hunkStart + 1;
    const newStart = hunkStart + 1;
    output.push(`@@ -${oldStart},${oldCount} +${newStart},${newCount} @@`);
    output.push(...hunkLines);

    i = hunkEnd;
  }

  return output.join("\n");
}

// ── Singleton ──

let instance: VersionHistory | null = null;

export function getVersionHistory(config?: Partial<VersionHistoryConfig>): VersionHistory {
  if (!instance) {
    instance = new VersionHistory(config);
  }
  return instance;
}
