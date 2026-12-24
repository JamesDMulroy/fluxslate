export interface LocaleDefinition {
  code: string;
  label: string;
  direction: "ltr" | "rtl";
  dictionaryWords: string[];
}

const LOCALES: LocaleDefinition[] = [
  {
    code: "en-US",
    label: "English (US)",
    direction: "ltr",
    dictionaryWords: ["color", "center", "organize", "favorite", "analyze", "behavior", "license", "editor", "document", "workspace"],
  },
  {
    code: "en-GB",
    label: "English (UK)",
    direction: "ltr",
    dictionaryWords: ["colour", "centre", "organise", "favourite", "analyse", "behaviour", "licence", "editor", "document", "workspace"],
  },
  {
    code: "es-ES",
    label: "Spanish",
    direction: "ltr",
    dictionaryWords: ["hola", "documento", "editor", "proyecto", "trabajo", "nota", "archivo", "carpeta", "idioma", "contenido"],
  },
  {
    code: "fr-FR",
    label: "French",
    direction: "ltr",
    dictionaryWords: ["bonjour", "document", "editeur", "projet", "travail", "note", "fichier", "dossier", "langue", "contenu"],
  },
  {
    code: "de-DE",
    label: "German",
    direction: "ltr",
    dictionaryWords: ["hallo", "dokument", "editor", "projekt", "arbeit", "notiz", "datei", "ordner", "sprache", "inhalt"],
  },
  {
    code: "ar-SA",
    label: "Arabic",
    direction: "rtl",
    dictionaryWords: ["مرحبا", "مستند", "محرر", "مشروع", "عمل", "ملاحظة", "ملف", "مجلد", "لغة", "محتوى"],
  },
  {
    code: "he-IL",
    label: "Hebrew",
    direction: "rtl",
    dictionaryWords: ["שלום", "מסמך", "עורך", "פרויקט", "עבודה", "הערה", "קובץ", "תיקיה", "שפה", "תוכן"],
  },
];

const TRANSLATIONS: Record<string, Partial<Record<string, string>>> = {
  "en-US": {
    "settings.general": "General",
    "settings.language": "Language",
    "settings.direction": "Text Direction",
  },
  "es-ES": {
    "settings.general": "General",
    "settings.language": "Idioma",
    "settings.direction": "Direccion del texto",
  },
  "fr-FR": {
    "settings.general": "General",
    "settings.language": "Langue",
    "settings.direction": "Direction du texte",
  },
  "de-DE": {
    "settings.general": "Allgemein",
    "settings.language": "Sprache",
    "settings.direction": "Textrichtung",
  },
  "ar-SA": {
    "settings.general": "عام",
    "settings.language": "اللغة",
    "settings.direction": "اتجاه النص",
  },
  "he-IL": {
    "settings.general": "כללי",
    "settings.language": "שפה",
    "settings.direction": "כיוון טקסט",
  },
};

function normalizeCandidate(locale: string | null | undefined): string {
  if (!locale) return "en-US";
  const lower = locale.toLowerCase();
  const exact = LOCALES.find((entry) => entry.code.toLowerCase() === lower);
  if (exact) return exact.code;
  const base = lower.split("-")[0];
  const partial = LOCALES.find((entry) => entry.code.toLowerCase().startsWith(`${base}-`));
  return partial?.code ?? "en-US";
}

export function getSupportedLocales(): LocaleDefinition[] {
  return LOCALES.map((entry) => ({ ...entry, dictionaryWords: [...entry.dictionaryWords] }));
}

export function getAvailableDictionaryCodes(): string[] {
  return LOCALES.map((entry) => entry.code);
}

export function detectSystemLocale(): string {
  if (typeof navigator === "undefined") return "en-US";
  return normalizeCandidate(navigator.language);
}

export function getLocaleDirection(locale: string): "ltr" | "rtl" {
  return LOCALES.find((entry) => entry.code === normalizeCandidate(locale))?.direction ?? "ltr";
}

export function getDictionaryWords(locale: string): string[] {
  return LOCALES.find((entry) => entry.code === normalizeCandidate(locale))?.dictionaryWords ?? [];
}

export function detectLanguageFromText(text: string): string {
  const sample = text.slice(0, 2000).toLowerCase();
  if (/[א-ת]/.test(sample)) return "he-IL";
  if (/[\u0600-\u06ff]/.test(sample)) return "ar-SA";

  const scores = LOCALES.map((locale) => {
    const score = locale.dictionaryWords.reduce((sum, word) => {
      const normalized = word.toLowerCase();
      return sum + (sample.includes(normalized) ? 1 : 0);
    }, 0);
    return { code: locale.code, score };
  });

  scores.sort((a, b) => b.score - a.score);
  return scores[0]?.score ? scores[0].code : "en-US";
}

export function translateKey(locale: string, key: string, params?: Record<string, string>): string {
  const normalized = normalizeCandidate(locale);
  const template = TRANSLATIONS[normalized]?.[key] ?? TRANSLATIONS["en-US"]?.[key] ?? key;
  if (!params) return template;
  return Object.entries(params).reduce(
    (result, [name, value]) => result.replaceAll(`{${name}}`, value),
    template,
  );
}

