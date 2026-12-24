// safeTauri.ts — Tauri APIs that no-op outside Tauri runtime (browser/iframe)
// Uses dynamic imports so non-Tauri runtimes (browser/iframe) never load
// the Tauri IPC bridge modules — those throw at module-load time when __TAURI_INTERNALS__ is absent.

const inTauri =
  typeof window !== "undefined" &&
  Boolean((window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__);

export const isTauri = (): boolean => inTauri;

export async function invoke<T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (!inTauri) return undefined as T;
  const mod = await import("@tauri-apps/api/core");
  return mod.invoke<T>(cmd, args);
}

type EventPayload<T> = { event: string; id: number; payload: T };
type Unlistener = () => void;

export async function listen<T = unknown>(
  event: string,
  handler: (e: EventPayload<T>) => void,
): Promise<Unlistener> {
  if (!inTauri) return () => {};
  const mod = await import("@tauri-apps/api/event");
  return mod.listen<T>(event, handler);
}

export async function emit(event: string, payload?: unknown): Promise<void> {
  if (!inTauri) return;
  const mod = await import("@tauri-apps/api/event");
  await mod.emit(event, payload);
}

type WindowLike = {
  minimize: () => Promise<void>;
  toggleMaximize: () => Promise<void>;
  close: () => Promise<void>;
  maximize: () => Promise<void>;
  unminimize: () => Promise<void>;
  setFullscreen: (b: boolean) => Promise<void>;
  isMaximized: () => Promise<boolean>;
  isMinimized: () => Promise<boolean>;
};

const noopWindow: WindowLike = {
  minimize: async () => {},
  toggleMaximize: async () => {},
  close: async () => {},
  maximize: async () => {},
  unminimize: async () => {},
  setFullscreen: async () => {},
  isMaximized: async () => false,
  isMinimized: async () => false,
};

let cachedTauriWindow: WindowLike | null = null;
export function getCurrentWindow(): WindowLike {
  if (!inTauri) return noopWindow;
  if (cachedTauriWindow) return cachedTauriWindow;
  void import("@tauri-apps/api/window").then((mod) => {
    cachedTauriWindow = mod.getCurrentWindow() as unknown as WindowLike;
  });
  return cachedTauriWindow ?? noopWindow;
}
