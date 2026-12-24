/**
 * Reading level analysis — Flesch-Kincaid and Gunning Fog indices.
 */

function countSyllables(word: string): number {
  word = word.toLowerCase().replace(/[^a-z]/g, "");
  if (word.length <= 3) return 1;
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
  word = word.replace(/^y/, "");
  const matches = word.match(/[aeiouy]{1,2}/g);
  return matches ? matches.length : 1;
}

export interface ReadingStats {
  words: number;
  sentences: number;
  syllables: number;
  complexWords: number;
  fleschKincaid: number; // grade level (US)
  gunningFog: number;    // grade level
  fleschEase: number;    // 0-100 (higher = easier)
  readingTime: number;   // minutes
  level: string;         // e.g. "Grade 8" or "College"
}

export function analyzeReadingLevel(text: string): ReadingStats {
  if (!text.trim()) {
    return { words: 0, sentences: 0, syllables: 0, complexWords: 0, fleschKincaid: 0, gunningFog: 0, fleschEase: 100, readingTime: 0, level: "N/A" };
  }

  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0).length || 1;
  const wordList = text.split(/\s+/).filter((w) => w.replace(/[^a-zA-Z]/g, "").length > 0);
  const words = wordList.length || 1;

  let syllables = 0;
  let complexWords = 0;
  for (const w of wordList) {
    const s = countSyllables(w);
    syllables += s;
    if (s >= 3) complexWords++;
  }

  // Flesch-Kincaid Grade Level
  const fk = 0.39 * (words / sentences) + 11.8 * (syllables / words) - 15.59;
  const fleschKincaid = Math.max(0, Math.round(fk * 10) / 10);

  // Flesch Reading Ease
  const fe = 206.835 - 1.015 * (words / sentences) - 84.6 * (syllables / words);
  const fleschEase = Math.max(0, Math.min(100, Math.round(fe * 10) / 10));

  // Gunning Fog Index
  const fog = 0.4 * ((words / sentences) + 100 * (complexWords / words));
  const gunningFog = Math.max(0, Math.round(fog * 10) / 10);

  const readingTime = Math.max(1, Math.ceil(words / 238));

  let level = "N/A";
  if (fleschKincaid <= 5) level = "Elementary";
  else if (fleschKincaid <= 8) level = `Grade ${Math.round(fleschKincaid)}`;
  else if (fleschKincaid <= 12) level = `Grade ${Math.round(fleschKincaid)}`;
  else if (fleschKincaid <= 16) level = "College";
  else level = "Graduate";

  return { words, sentences, syllables, complexWords, fleschKincaid, gunningFog, fleschEase, readingTime, level };
}
