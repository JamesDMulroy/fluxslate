import type { FolderItem, TagDefinition, Tab } from "../types";

export interface FolderNode extends FolderItem {
  children: FolderNode[];
}

export interface TagTreeItem extends TagDefinition {
  fullPath: string;
  children: TagTreeItem[];
  documentCount: number;
}

export function buildFolderTree(folders: FolderItem[]): FolderNode[] {
  const byParent = new Map<string | null, FolderItem[]>();
  for (const folder of folders) {
    const list = byParent.get(folder.parentId) ?? [];
    list.push(folder);
    byParent.set(folder.parentId, list);
  }

  const walk = (parentId: string | null): FolderNode[] =>
    (byParent.get(parentId) ?? [])
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((folder) => ({ ...folder, children: walk(folder.id) }));

  return walk(null);
}

export function collectFolderIds(folders: FolderItem[], rootId: string): string[] {
  const children = folders.filter((folder) => folder.parentId === rootId);
  return [rootId, ...children.flatMap((child) => collectFolderIds(folders, child.id))];
}

export function buildTagTree(definitions: TagDefinition[], tabs: Tab[]): TagTreeItem[] {
  const inferred = new Map<string, TagDefinition>();

  for (const tab of tabs) {
    for (const rawTag of tab.tags ?? []) {
      const segments = rawTag.replace(/^#/, "").split("/").map((segment) => segment.trim()).filter(Boolean);
      let parentId: string | null = null;
      let path = "";
      for (const segment of segments) {
        path = path ? `${path}/${segment}` : segment;
        if (!inferred.has(path)) {
          inferred.set(path, { id: path, name: segment, parentId });
        }
        parentId = path;
      }
    }
  }

  for (const definition of definitions) {
    inferred.set(definition.id, definition);
  }

  const nodes = [...inferred.values()].map((definition) => ({
    ...definition,
    fullPath: buildTagPath(definition.id, inferred),
    children: [] as TagTreeItem[],
    documentCount: countTagDocuments(definition.id, tabs, inferred),
  }));
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const roots: TagTreeItem[] = [];

  for (const node of nodes) {
    if (node.parentId && byId.has(node.parentId)) {
      byId.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortTree = (items: TagTreeItem[]) => {
    items.sort((a, b) => a.name.localeCompare(b.name));
    items.forEach((item) => sortTree(item.children));
  };
  sortTree(roots);
  return roots;
}

function buildTagPath(id: string, definitions: Map<string, TagDefinition>): string {
  const seen = new Set<string>();
  const parts: string[] = [];
  let current = definitions.get(id);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    parts.unshift(current.name);
    current = current.parentId ? definitions.get(current.parentId) : undefined;
  }
  return parts.join("/");
}

function countTagDocuments(tagId: string, tabs: Tab[], definitions: Map<string, TagDefinition>): number {
  const fullPath = buildTagPath(tagId, definitions);
  return tabs.filter((tab) =>
    (tab.tags ?? []).some((tag) => {
      const cleaned = tag.replace(/^#/, "");
      return cleaned === fullPath || cleaned.startsWith(`${fullPath}/`);
    }),
  ).length;
}
