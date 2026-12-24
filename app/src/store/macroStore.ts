import { create } from "zustand";
import {
  foldInsertFragments,
  MACROS_STORAGE_KEY,
  type Macro,
  newMacro,
  parseMacros,
  removeMacro as removeMacroFromList,
  serializeMacros,
  upsertMacro,
} from "../lib/macros";

/**
 * Macro recorder state (additive, app-level — no fs/disk involvement).
 *
 * Recording captures inserted-text fragments from the active editor's
 * ProseMirror transaction stream (wired in MacroPanel via the editor handle's
 * getEditor()); the fragments buffer here and, when saved with a name, become a
 * persisted macro. Replay is driven from the panel through the editor's public
 * insertContent command. None of this touches the frozen editor internals.
 *
 * Persistence uses localStorage in the established `fluxslate.*` style (mirrors
 * focusMode), so macros survive reloads without needing the workspace fs.
 */

const loadMacros = (): Macro[] => {
  try {
    return parseMacros(localStorage.getItem(MACROS_STORAGE_KEY));
  } catch {
    return [];
  }
};

const persist = (macros: Macro[]) => {
  try {
    localStorage.setItem(MACROS_STORAGE_KEY, serializeMacros(macros));
  } catch {
    /* non-persistent context */
  }
};

interface MacroState {
  macros: Macro[];
  panelOpen: boolean;
  recording: boolean;
  /** Raw inserted-text fragments captured during the current recording. */
  recordedFragments: string[];
  setPanelOpen: (open: boolean) => void;
  startRecording: () => void;
  stopRecording: () => void;
  appendFragment: (text: string) => void;
  discardRecording: () => void;
  /** Save the current recording under `name`; returns the saved macro or null. */
  saveRecording: (name: string) => Macro | null;
  deleteMacro: (id: string) => void;
}

export const useMacroStore = create<MacroState>((set, get) => ({
  macros: loadMacros(),
  panelOpen: false,
  recording: false,
  recordedFragments: [],

  setPanelOpen: (open) => set({ panelOpen: open }),

  startRecording: () => set({ recording: true, recordedFragments: [] }),

  stopRecording: () => set({ recording: false }),

  appendFragment: (text) => {
    if (!text || !get().recording) return;
    set((state) => ({ recordedFragments: [...state.recordedFragments, text] }));
  },

  discardRecording: () => set({ recording: false, recordedFragments: [] }),

  saveRecording: (name) => {
    const trimmed = name.trim();
    const fragments = get().recordedFragments;
    if (!trimmed || fragments.length === 0) return null;
    const macro = newMacro(trimmed, foldInsertFragments(fragments));
    if (macro.steps.length === 0) return null;
    const nextMacros = upsertMacro(get().macros, macro);
    persist(nextMacros);
    set({ macros: nextMacros, recording: false, recordedFragments: [] });
    return macro;
  },

  deleteMacro: (id) => {
    const nextMacros = removeMacroFromList(get().macros, id);
    persist(nextMacros);
    set({ macros: nextMacros });
  },
}));
