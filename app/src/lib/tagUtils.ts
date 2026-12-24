/**
 * Nested tag utilities for FluxSlate.
 *
 * Tags support slash-delimited hierarchy: "project/client/acme"
 * builds a tree: project -> client -> acme.
 */

export interface TagNode {
  /** Segment name (e.g. "client") */
  name: string;
  /** Full path from root (e.g. "project/client") */
  fullPath: string;
  /** Number of documents directly tagged with this exact path */
  count: number;
  /** Children nodes */
  children: TagNode[];
}

/** Parse a flat tag string into path segments. */
export function parseTag(tag: string): string[] {
  return tag
    .replace(/^#/, "")
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Build a tag tree from a flat array of tag strings (collected across all tabs). */
export function buildTagTree(allTags: string[]): TagNode[] {
  const root: TagNode[] = [];

  for (const tag of allTags) {
    const segments = parseTag(tag);
    let currentLevel = root;
    let pathSoFar = "";

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      pathSoFar = pathSoFar ? `${pathSoFar}/${seg}` : seg;

      let existing = currentLevel.find((n) => n.name === seg);
      if (!existing) {
        existing = { name: seg, fullPath: pathSoFar, count: 0, children: [] };
        currentLevel.push(existing);
      }

      // Only count exact-match (leaf tag is the full tag string)
      if (i === segments.length - 1) {
        existing.count++;
      }

      currentLevel = existing.children;
    }
  }

  // Sort alphabetically at each level
  const sortLevel = (nodes: TagNode[]) => {
    nodes.sort((a, b) => a.name.localeCompare(b.name));
    for (const n of nodes) sortLevel(n.children);
  };
  sortLevel(root);

  return root;
}

/** Get all unique tags from a tabs array. */
export function collectTags(tabs: { tags?: string[] }[]): string[] {
  const all: string[] = [];
  for (const tab of tabs) {
    if (tab.tags) {
      for (const t of tab.tags) all.push(t);
    }
  }
  return all;
}

/** Count total documents (recursively) under a tag node. */
export function totalCount(node: TagNode): number {
  let c = node.count;
  for (const child of node.children) c += totalCount(child);
  return c;
}

/** Check if a tab matches a tag path (exact or descendant). */
export function tabMatchesTag(tabTags: string[] | undefined, tagPath: string): boolean {
  if (!tabTags) return false;
  return tabTags.some((t) => {
    const cleaned = t.replace(/^#/, "");
    return cleaned === tagPath || cleaned.startsWith(tagPath + "/");
  });
}
