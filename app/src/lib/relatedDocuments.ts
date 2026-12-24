import type { Tab } from "../types";
import { relatedFromTabs } from "./localRAG";

export interface RelatedDocumentResult {
  tab: Tab;
  score: number;
  reason: string;
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 3)
  );
}

export function findRelatedTabs(activeTab: Tab, tabs: Tab[], options?: { limit?: number }): RelatedDocumentResult[] {
  const limit = options?.limit ?? 8;
  const others = tabs.filter((t) => t.id !== activeTab.id);
  if (others.length === 0) return [];

  const bySemantic = new Map<string, number>();
  for (const chunk of relatedFromTabs(activeTab.content || activeTab.title, tabs, limit * 2)) {
    bySemantic.set(chunk.tabId, Math.max(bySemantic.get(chunk.tabId) ?? 0, chunk.score));
  }

  const activeTokens = tokenize(`${activeTab.title} ${activeTab.content.slice(0, 1500)}`);
  const scored = others.map((tab) => {
    const tabTokens = tokenize(`${tab.title} ${tab.content.slice(0, 1500)}`);
    const overlapCount = [...activeTokens].filter((token) => tabTokens.has(token)).length;
    const unionCount = new Set([...activeTokens, ...tabTokens]).size || 1;
    const overlapScore = overlapCount / unionCount;
    const semanticScore = bySemantic.get(tab.id) ?? 0;
    const titleBoost = tab.title && activeTab.title && tab.title.toLowerCase() === activeTab.title.toLowerCase() ? 0.25 : 0;
    const score = Math.min(1, semanticScore * 0.75 + overlapScore * 0.25 + titleBoost);
    const reasons: string[] = [];
    if (semanticScore > 0.12) reasons.push("similar content");
    if (overlapCount > 1) reasons.push(`${overlapCount} shared keywords`);
    if (titleBoost > 0) reasons.push("matching title");
    return { tab, score, reason: reasons.join(" • ") || "contextually related" };
  });

  return scored.filter((item) => item.score > 0.05).sort((a, b) => b.score - a.score).slice(0, limit);
}
