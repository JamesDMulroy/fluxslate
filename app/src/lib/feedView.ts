/**
 * Feed View
 *
 * A structured-content feed for status updates with emoji reactions.
 * Pure data layer: types, validation, reducers. UI is wired separately
 * via the same shape that other lib/* modules expose (e.g. dailyNotes,
 * documentProperties).
 *
 * No external dependencies; safe to consume from React components,
 * collab handlers, or headless tooling.
 */

// ── Types ──

/** A single emoji reaction bucket on a feed item. */
export interface FeedReaction {
  /** Emoji glyph (e.g. "👍", "🎉"). One bucket per unique emoji. */
  emoji: string;
  /** User IDs that have reacted with this emoji. Deduplicated. */
  userIds: string[];
}

/** A status-update entry in a feed. */
export interface FeedItem {
  /** Stable unique id (uuid or nanoid). */
  id: string;
  /** Author user id. */
  authorId: string;
  /** Plain-text body. Block-level rich content lives in `blocks`. */
  text: string;
  /** Optional structured block payload (TipTap JSON, opaque to feed layer). */
  blocks?: unknown;
  /** Unix epoch ms the item was created. */
  createdAt: number;
  /** Unix epoch ms the item was last edited; undefined if never edited. */
  editedAt?: number;
  /** Reaction buckets keyed by emoji. */
  reactions: FeedReaction[];
  /** Optional thread/parent id for replies. */
  parentId?: string;
  /** Pinned to top of feed. */
  pinned?: boolean;
}

/** A feed is an ordered list of items plus metadata. */
export interface Feed {
  /** Stable feed id (e.g. document id, channel id). */
  id: string;
  /** Display title. */
  title: string;
  /** Feed items, ordered newest-first by convention. */
  items: FeedItem[];
}

/** Input for creating a new feed item. `id` and `createdAt` are filled by the caller. */
export interface NewFeedItemInput {
  id: string;
  authorId: string;
  text: string;
  blocks?: unknown;
  createdAt: number;
  parentId?: string;
}

// ── Validation ──

/** Maximum body length before we reject; matches typical status-update caps. */
export const MAX_FEED_TEXT_LENGTH = 5000;

/** Result of a validation pass. */
export type ValidationResult =
  | { ok: true }
  | { ok: false; reason: string };

/** Validate a new-item input. Pure function; no side effects. */
export function validateNewItem(input: NewFeedItemInput): ValidationResult {
  if (!input.id) return { ok: false, reason: "id is required" };
  if (!input.authorId) return { ok: false, reason: "authorId is required" };
  if (typeof input.text !== "string") return { ok: false, reason: "text must be a string" };
  if (input.text.length === 0 && input.blocks === undefined) {
    return { ok: false, reason: "item must have text or blocks" };
  }
  if (input.text.length > MAX_FEED_TEXT_LENGTH) {
    return { ok: false, reason: `text exceeds ${MAX_FEED_TEXT_LENGTH} chars` };
  }
  if (!Number.isFinite(input.createdAt) || input.createdAt < 0) {
    return { ok: false, reason: "createdAt must be a non-negative finite number" };
  }
  return { ok: true };
}

/** Single-codepoint check is not enough (combined emoji exist), so just guard non-empty + length. */
export function isValidEmoji(emoji: string): boolean {
  if (typeof emoji !== "string") return false;
  if (emoji.length === 0 || emoji.length > 16) return false;
  // Disallow whitespace-only and ascii-only strings (keep it actually emoji-ish).
  if (/^\s*$/.test(emoji)) return false;
  if (/^[\x20-\x7E]+$/.test(emoji)) return false;
  return true;
}

// ── Reducers ──

/** Append a new item to the feed (newest-first). Returns a new Feed; original is untouched. */
export function addItem(feed: Feed, input: NewFeedItemInput): Feed {
  const v = validateNewItem(input);
  if (!v.ok) throw new Error(`feedView.addItem: ${v.reason}`);
  const item: FeedItem = {
    id: input.id,
    authorId: input.authorId,
    text: input.text,
    blocks: input.blocks,
    createdAt: input.createdAt,
    reactions: [],
    parentId: input.parentId,
  };
  return { ...feed, items: [item, ...feed.items] };
}

/** Edit an existing item's text/blocks. No-op if id not found. */
export function editItem(
  feed: Feed,
  id: string,
  patch: { text?: string; blocks?: unknown },
  editedAt: number,
): Feed {
  const idx = feed.items.findIndex((it) => it.id === id);
  if (idx < 0) return feed;
  const current = feed.items[idx]!;
  const next: FeedItem = {
    ...current,
    text: patch.text ?? current.text,
    blocks: patch.blocks === undefined ? current.blocks : patch.blocks,
    editedAt,
  };
  const items = feed.items.slice();
  items[idx] = next;
  return { ...feed, items };
}

/** Remove an item by id. No-op if missing. */
export function removeItem(feed: Feed, id: string): Feed {
  const items = feed.items.filter((it) => it.id !== id);
  if (items.length === feed.items.length) return feed;
  return { ...feed, items };
}

/** Toggle a user's reaction with a given emoji on an item. Adds bucket if needed. */
export function toggleReaction(
  feed: Feed,
  itemId: string,
  userId: string,
  emoji: string,
): Feed {
  if (!isValidEmoji(emoji)) {
    throw new Error("feedView.toggleReaction: invalid emoji");
  }
  if (!userId) throw new Error("feedView.toggleReaction: userId is required");

  const idx = feed.items.findIndex((it) => it.id === itemId);
  if (idx < 0) return feed;
  const item = feed.items[idx]!;

  const bucketIdx = item.reactions.findIndex((r) => r.emoji === emoji);
  let nextReactions: FeedReaction[];

  if (bucketIdx < 0) {
    // No bucket yet — create it with this user.
    nextReactions = [...item.reactions, { emoji, userIds: [userId] }];
  } else {
    const bucket = item.reactions[bucketIdx]!;
    const has = bucket.userIds.includes(userId);
    const updated: FeedReaction = has
      ? { emoji, userIds: bucket.userIds.filter((u) => u !== userId) }
      : { emoji, userIds: [...bucket.userIds, userId] };

    if (updated.userIds.length === 0) {
      nextReactions = item.reactions.filter((_, i) => i !== bucketIdx);
    } else {
      nextReactions = item.reactions.slice();
      nextReactions[bucketIdx] = updated;
    }
  }

  const items = feed.items.slice();
  items[idx] = { ...item, reactions: nextReactions };
  return { ...feed, items };
}

/** Total reaction count across all buckets on an item. */
export function reactionCount(item: FeedItem): number {
  let n = 0;
  for (const r of item.reactions) n += r.userIds.length;
  return n;
}

/** True if the user has reacted with this emoji on this item. */
export function hasUserReacted(item: FeedItem, userId: string, emoji: string): boolean {
  const bucket = item.reactions.find((r) => r.emoji === emoji);
  return bucket ? bucket.userIds.includes(userId) : false;
}

// ── Selectors ──

/** Top-level items (no parent), pinned first then newest-first. */
export function topLevelItems(feed: Feed): FeedItem[] {
  const top = feed.items.filter((it) => !it.parentId);
  return top.slice().sort((a, b) => {
    const pa = a.pinned ? 1 : 0;
    const pb = b.pinned ? 1 : 0;
    if (pa !== pb) return pb - pa;
    return b.createdAt - a.createdAt;
  });
}

/** Replies for a given parent id, oldest-first (chronological thread order). */
export function repliesFor(feed: Feed, parentId: string): FeedItem[] {
  return feed.items
    .filter((it) => it.parentId === parentId)
    .slice()
    .sort((a, b) => a.createdAt - b.createdAt);
}

/** Create an empty feed. */
export function createFeed(id: string, title: string): Feed {
  return { id, title, items: [] };
}
