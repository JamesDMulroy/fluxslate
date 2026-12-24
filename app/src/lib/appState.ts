/**
 * Renderer settings/state, kept by Rust in fixed files (replaces the Tauri store plugin, whose
 * path argument could escape the app data folder). Same get/set surface as the plugin's store;
 * the old file names below only select a store, they are never used as paths.
 */
import { invoke } from "./safeTauri";

const STORES: Record<string, string> = { "fluxslate-state.json": "state", "fluxslate-databases.json": "databases" };

export type AppStateStore = {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
};

export async function load(fileName: string): Promise<AppStateStore> {
  const store = STORES[fileName];
  if (!store) throw new Error(`Unknown app state store: ${fileName}`);
  return {
    async get<T>(key: string) {
      const v = await invoke<T | null>("app_state_get", { store, key });
      return v ?? undefined;
    },
    async set(key: string, value: unknown) {
      await invoke("app_state_set", { store, key, value });
    },
  };
}

/** A one-time notice when saved settings were corrupt or too large (the app started with defaults). */
export function takeAppStateNotice(): Promise<string | null> {
  return invoke<string | null>("app_state_take_notice");
}
