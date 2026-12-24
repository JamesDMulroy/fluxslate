/**
 * Building Blocks — custom reusable content snippets.
 *
 * Smaller-grain reuse than full document templates. Users can save any
 * selected text/content as a named block and insert it anywhere via the
 * slash command menu or Building Blocks panel.
 *
 * Parity with common editor features: custom building blocks, reusable
 * named content blocks insertable anywhere.
 *
 * Storage: localStorage (no Tauri dependency required for fast access).
 */

const LS_KEY = 'fluxslate-building-blocks';

export interface BuildingBlock {
  id: string;
  name: string;
  description: string;
  /** HTML or plain text content (matches TipTap HTML output) */
  content: string;
  /** Category for organization */
  category: string;
  createdAt: number;
  updatedAt: number;
  /** How many times this block has been inserted */
  useCount: number;
}

let blockCounter = 1;

function generateId(): string {
  return `bb-${Date.now()}-${blockCounter++}`;
}

// ── Persistence ──

function loadFromStorage(): BuildingBlock[] {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as BuildingBlock[];
  } catch {
    return [];
  }
}

function saveToStorage(blocks: BuildingBlock[]): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(blocks));
  } catch {
    // Storage full or unavailable — non-fatal
  }
}

// ── Public API ──

/** Get all building blocks, sorted by most recently updated */
export function getBlocks(): BuildingBlock[] {
  return loadFromStorage().sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Get blocks for a specific category */
export function getBlocksByCategory(category: string): BuildingBlock[] {
  return getBlocks().filter((b) => b.category === category);
}

/** Get all unique categories */
export function getCategories(): string[] {
  const blocks = loadFromStorage();
  const cats = new Set<string>(blocks.map((b) => b.category).filter(Boolean));
  return Array.from(cats).sort();
}

/** Get blocks sorted by use count (most used first) */
export function getMostUsedBlocks(limit = 5): BuildingBlock[] {
  return loadFromStorage()
    .sort((a, b) => b.useCount - a.useCount)
    .slice(0, limit);
}

/** Create a new building block */
export function createBlock(
  name: string,
  content: string,
  options?: { description?: string; category?: string }
): BuildingBlock {
  const blocks = loadFromStorage();
  const now = Date.now();
  const block: BuildingBlock = {
    id: generateId(),
    name: name.trim(),
    description: options?.description?.trim() ?? '',
    content,
    category: options?.category?.trim() ?? 'General',
    createdAt: now,
    updatedAt: now,
    useCount: 0,
  };
  saveToStorage([...blocks, block]);
  return block;
}

/** Update an existing building block */
export function updateBlock(
  id: string,
  patch: Partial<Pick<BuildingBlock, 'name' | 'description' | 'content' | 'category'>>
): BuildingBlock | null {
  const blocks = loadFromStorage();
  const idx = blocks.findIndex((b) => b.id === id);
  if (idx === -1) return null;
  const updated: BuildingBlock = { ...blocks[idx], ...patch, updatedAt: Date.now() };
  blocks[idx] = updated;
  saveToStorage(blocks);
  return updated;
}

/** Delete a building block */
export function deleteBlock(id: string): boolean {
  const blocks = loadFromStorage();
  const filtered = blocks.filter((b) => b.id !== id);
  if (filtered.length === blocks.length) return false;
  saveToStorage(filtered);
  return true;
}

/** Mark a block as used (increments use count) */
export function recordBlockUsage(id: string): void {
  const blocks = loadFromStorage();
  const idx = blocks.findIndex((b) => b.id === id);
  if (idx === -1) return;
  blocks[idx] = { ...blocks[idx], useCount: blocks[idx].useCount + 1 };
  saveToStorage(blocks);
}

/** Search blocks by name or description */
export function searchBlocks(query: string): BuildingBlock[] {
  if (!query.trim()) return getBlocks();
  const q = query.toLowerCase();
  return getBlocks().filter(
    (b) =>
      b.name.toLowerCase().includes(q) ||
      b.description.toLowerCase().includes(q) ||
      b.category.toLowerCase().includes(q)
  );
}

/** Dispatch a custom event to insert a block's content into the active editor */
export function insertBlockIntoEditor(block: BuildingBlock): void {
  recordBlockUsage(block.id);
  window.dispatchEvent(
    new CustomEvent('fluxslate:insert-html', {
      detail: { html: block.content },
    })
  );
}
