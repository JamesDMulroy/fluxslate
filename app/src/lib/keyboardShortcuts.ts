export type ShortcutActionId =
  | "new-note"
  | "new-doc"
  | "open-file"
  | "save-file"
  | "save-as"
  | "close-tab"
  | "restore-tab"
  | "print"
  | "split-view"
  | "settings"
  | "document-browser"
  | "outline"
  | "version-history"
  | "suggesting"
  | "ai-generator"
  | "comments"
  | "graph-view"
  | "spellcheck"
  | "thesaurus"
  | "writing-assistant"
  | "focus-mode"
  | "help"
  | "quick-capture"
  | "daily-notes"
  | "folder-sidebar"
  | "keyboard-shortcuts"
  | "debugger"
  | "repl"
  | "command-palette";

export type ShortcutDefinition = {
  action: ShortcutActionId;
  label: string;
  category: string;
  defaultBinding: string;
};

export type ShortcutBindings = Record<ShortcutActionId, string>;

export const SHORTCUT_DEFINITIONS: ShortcutDefinition[] = [
  { action: "new-note", label: "New Note", category: "File", defaultBinding: "Ctrl+N" },
  { action: "new-doc", label: "New Document", category: "File", defaultBinding: "Ctrl+Shift+N" },
  { action: "open-file", label: "Open File", category: "File", defaultBinding: "Ctrl+O" },
  { action: "save-file", label: "Save", category: "File", defaultBinding: "Ctrl+S" },
  { action: "save-as", label: "Save As", category: "File", defaultBinding: "Ctrl+Shift+S" },
  { action: "close-tab", label: "Close Tab", category: "File", defaultBinding: "Ctrl+W" },
  { action: "restore-tab", label: "Restore Closed Tab", category: "File", defaultBinding: "Ctrl+Shift+T" },
  { action: "print", label: "Print", category: "File", defaultBinding: "Ctrl+P" },
  { action: "command-palette", label: "Command Palette", category: "Panels", defaultBinding: "Ctrl+K" },
  { action: "split-view", label: "Split View", category: "View", defaultBinding: "Ctrl+\\" },
  { action: "settings", label: "Settings", category: "Panels", defaultBinding: "Ctrl+," },
  { action: "document-browser", label: "Document Browser", category: "Panels", defaultBinding: "Ctrl+Shift+B" },
  { action: "outline", label: "Document Outline", category: "Panels", defaultBinding: "Ctrl+Shift+O" },
  { action: "version-history", label: "Version History", category: "Panels", defaultBinding: "Ctrl+Shift+H" },
  { action: "suggesting", label: "Suggesting Mode", category: "Panels", defaultBinding: "Ctrl+Shift+E" },
  { action: "ai-generator", label: "AI Content Generator", category: "Panels", defaultBinding: "Ctrl+Shift+G" },
  { action: "comments", label: "Add Comment", category: "Panels", defaultBinding: "Ctrl+Alt+M" },
  { action: "graph-view", label: "Graph View", category: "Panels", defaultBinding: "Ctrl+G" },
  { action: "spellcheck", label: "Spell Check Panel", category: "Panels", defaultBinding: "F7" },
  { action: "thesaurus", label: "Thesaurus Panel", category: "Panels", defaultBinding: "Shift+F7" },
  { action: "writing-assistant", label: "Writing Assistant", category: "Panels", defaultBinding: "F8" },
  { action: "focus-mode", label: "Focus Mode", category: "View", defaultBinding: "F11" },
  { action: "help", label: "Help", category: "Panels", defaultBinding: "F1" },
  { action: "quick-capture", label: "Quick Capture", category: "Panels", defaultBinding: "Ctrl+Shift+Space" },
  { action: "daily-notes", label: "Daily Notes", category: "Panels", defaultBinding: "Ctrl+Shift+D" },
  { action: "folder-sidebar", label: "Folder Sidebar", category: "Panels", defaultBinding: "Ctrl+Shift+F" },
  { action: "keyboard-shortcuts", label: "Keyboard Shortcuts", category: "Panels", defaultBinding: "F2" },
  { action: "debugger", label: "Debugger", category: "Panels", defaultBinding: "F9" },
  { action: "repl", label: "Notebook / REPL", category: "Panels", defaultBinding: "Ctrl+`" },
];

const STORAGE_KEY = "fluxslate-shortcut-bindings";

export function getDefaultShortcutBindings(): ShortcutBindings {
  return SHORTCUT_DEFINITIONS.reduce((acc, item) => {
    acc[item.action] = item.defaultBinding;
    return acc;
  }, {} as ShortcutBindings);
}

export function loadShortcutBindings(): ShortcutBindings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultShortcutBindings();
    return { ...getDefaultShortcutBindings(), ...(JSON.parse(raw) as Partial<ShortcutBindings>) };
  } catch {
    return getDefaultShortcutBindings();
  }
}

export function saveShortcutBindings(bindings: ShortcutBindings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(bindings));
  window.dispatchEvent(new CustomEvent("fluxslate:shortcuts-updated"));
}

function normalizeKeyName(key: string): string {
  if (key === " ") return "Space";
  if (key === "Esc") return "Escape";
  if (key.length === 1) return key.toUpperCase();
  return key;
}

export function normalizeShortcut(binding: string): string {
  const parts = binding
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean)
    .map(normalizeKeyName);
  const modifiers = ["Ctrl", "Alt", "Shift", "Meta"].filter((modifier) => parts.includes(modifier));
  const keys = parts.filter((part) => !modifiers.includes(part));
  return [...modifiers, ...keys].join("+");
}

export function eventToShortcut(event: KeyboardEvent | React.KeyboardEvent): string {
  const parts: string[] = [];
  if (event.ctrlKey || event.metaKey) parts.push("Ctrl");
  if (event.altKey) parts.push("Alt");
  if (event.shiftKey) parts.push("Shift");
  const key = normalizeKeyName(event.key);
  if (!["Control", "Shift", "Alt", "Meta"].includes(key)) {
    parts.push(key);
  }
  return normalizeShortcut(parts.join("+"));
}

export function matchesShortcut(event: KeyboardEvent, binding: string): boolean {
  return normalizeShortcut(binding) === eventToShortcut(event);
}
