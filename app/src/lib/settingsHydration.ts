import type { Settings } from "../types";

/**
 * Normalize a persisted Settings object on load: backfill locale from the system
 * locale, derive spell/grammar languages from locale, and guarantee at least one
 * installed dictionary. Pure — the caller passes in the resolved system locale so
 * this stays testable (no navigator/Tauri access here).
 *
 * Behavior-preserving extraction from appStore.init(). NOTE the precedence traps:
 * spellCheckLanguage/grammarCheckLanguage fall back to the ORIGINAL persisted.locale
 * (NOT the freshly-backfilled locale), matching the legacy code exactly.
 */
export function normalizeHydratedSettings(persisted: Settings, systemLocale: string): Settings {
  return {
    ...persisted,
    locale: persisted.locale || systemLocale,
    spellCheckLanguage: persisted.spellCheckLanguage || persisted.locale || "en-US",
    grammarCheckLanguage: persisted.grammarCheckLanguage || persisted.locale || "en-US",
    installedDictionaries: persisted.installedDictionaries?.length ? persisted.installedDictionaries : ["en-US"],
  };
}
