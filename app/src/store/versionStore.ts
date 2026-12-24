import { create } from "zustand";
import type { VersionSnapshot } from "../types";

let nextSnapId = 1;
function genSnapId() {
  return `snap-${nextSnapId++}-${Date.now()}`;
}

interface VersionState {
  /** Map of tabId -> array of snapshots (newest first) */
  snapshots: Record<string, VersionSnapshot[]>;

  /** Save a snapshot for a tab */
  saveSnapshot: (tabId: string, title: string, content: string, label?: string) => void;

  /** Get snapshots for a tab */
  getSnapshots: (tabId: string) => VersionSnapshot[];

  /** Delete a snapshot */
  deleteSnapshot: (tabId: string, snapshotId: string) => void;

  /** Clear all snapshots for a tab */
  clearSnapshots: (tabId: string) => void;
}

export const useVersionStore = create<VersionState>((set, get) => ({
  snapshots: {},

  saveSnapshot: (tabId, title, content, label) => {
    const snap: VersionSnapshot = {
      id: genSnapId(),
      tabId,
      timestamp: new Date().toISOString(),
      title,
      content,
      label,
    };
    set((s) => {
      const existing = s.snapshots[tabId] ?? [];
      // Keep max 50 snapshots per tab
      const updated = [snap, ...existing].slice(0, 50);
      return { snapshots: { ...s.snapshots, [tabId]: updated } };
    });
  },

  getSnapshots: (tabId) => {
    return get().snapshots[tabId] ?? [];
  },

  deleteSnapshot: (tabId, snapshotId) => {
    set((s) => {
      const existing = s.snapshots[tabId] ?? [];
      return {
        snapshots: {
          ...s.snapshots,
          [tabId]: existing.filter((snap) => snap.id !== snapshotId),
        },
      };
    });
  },

  clearSnapshots: (tabId) => {
    set((s) => ({
      snapshots: { ...s.snapshots, [tabId]: [] },
    }));
  },
}));
