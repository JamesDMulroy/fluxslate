import { create } from "zustand";
import type { WikiPage } from "../types";

let nextWikiId = 1;
function genWikiId() {
  return `wiki-${nextWikiId++}-${Date.now()}`;
}

interface WikiState {
  pages: WikiPage[];
  activePageId: string | null;

  createPage: (title: string, parentId?: string | null) => string;
  updatePage: (pageId: string, patch: Partial<WikiPage>) => void;
  deletePage: (pageId: string) => void;
  setActivePage: (pageId: string | null) => void;
  getChildren: (parentId: string | null) => WikiPage[];
  getBacklinks: (pageId: string) => WikiPage[];
  recomputeBacklinks: () => void;
  findPageByTitle: (title: string) => WikiPage | undefined;
}

/** Extract [[page name]] links from content */
function extractWikiLinks(content: string): string[] {
  const regex = /\[\[([^\]]+)\]\]/g;
  const links: string[] = [];
  let match;
  while ((match = regex.exec(content)) !== null) {
    links.push(match[1].trim());
  }
  return links;
}

export const useWikiStore = create<WikiState>((set, get) => ({
  pages: [],
  activePageId: null,

  createPage: (title, parentId = null) => {
    const id = genWikiId();
    const now = new Date().toISOString();
    const page: WikiPage = {
      id,
      title,
      parentId: parentId ?? null,
      content: "",
      created: now,
      modified: now,
      backlinks: [],
    };
    set((s) => ({ pages: [...s.pages, page], activePageId: id }));
    return id;
  },

  updatePage: (pageId, patch) => {
    set((s) => ({
      pages: s.pages.map((p) =>
        p.id === pageId
          ? { ...p, ...patch, modified: new Date().toISOString() }
          : p
      ),
    }));
    // Recompute backlinks after content change
    if (patch.content !== undefined) {
      get().recomputeBacklinks();
    }
  },

  deletePage: (pageId) => {
    set((s) => {
      const pages = s.pages.filter((p) => p.id !== pageId);
      // Orphan children to root
      const reparented = pages.map((p) =>
        p.parentId === pageId ? { ...p, parentId: null } : p
      );
      return {
        pages: reparented,
        activePageId: s.activePageId === pageId ? null : s.activePageId,
      };
    });
  },

  setActivePage: (pageId) => {
    set({ activePageId: pageId });
  },

  getChildren: (parentId) => {
    return get().pages.filter((p) => p.parentId === parentId);
  },

  getBacklinks: (pageId) => {
    const page = get().pages.find((p) => p.id === pageId);
    if (!page) return [];
    return get().pages.filter((p) => page.backlinks.includes(p.id));
  },

  recomputeBacklinks: () => {
    const pages = get().pages;
    // Build title->id map
    const titleToId = new Map<string, string>();
    for (const p of pages) {
      titleToId.set(p.title.toLowerCase(), p.id);
    }
    // For each page, find all pages that link TO it
    const backlinksMap = new Map<string, string[]>();
    for (const p of pages) {
      backlinksMap.set(p.id, []);
    }
    for (const p of pages) {
      const links = extractWikiLinks(p.content);
      for (const linkTitle of links) {
        const targetId = titleToId.get(linkTitle.toLowerCase());
        if (targetId && targetId !== p.id) {
          const existing = backlinksMap.get(targetId) ?? [];
          if (!existing.includes(p.id)) {
            existing.push(p.id);
            backlinksMap.set(targetId, existing);
          }
        }
      }
    }
    set((s) => ({
      pages: s.pages.map((p) => ({
        ...p,
        backlinks: backlinksMap.get(p.id) ?? [],
      })),
    }));
  },

  findPageByTitle: (title) => {
    return get().pages.find(
      (p) => p.title.toLowerCase() === title.toLowerCase()
    );
  },
}));
