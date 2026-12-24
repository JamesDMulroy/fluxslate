/**
 * Comprehensive rule-based grammar, style, and writing assistant engine.
 * No external API -- runs entirely in the browser.
 *
 * Features:
 *   - Grammar rules (subject-verb, articles, apostrophes, fragments, comma splices, double negatives)
 *   - Style analysis (passive voice, adverb overuse, weak verbs, cliches, wordy phrases, redundancies)
 *   - Readability scoring (Flesch-Kincaid, Flesch Reading Ease, Gunning Fog, Coleman-Liau)
 *   - Vocabulary diversity & sentence variety
 *   - Writing report export (JSON / Markdown)
 */

// ── Types ────────────────────────────────────────────────────────────

export type IssueSeverity = "error" | "warning" | "suggestion" | "style";

export interface GrammarIssue {
  type: "grammar" | "style" | "spelling";
  severity: IssueSeverity;
  message: string;
  offset: number;
  length: number;
  suggestion?: string;
  rule: string;
}

export interface ReadabilityScores {
  fleschReadingEase: number;
  fleschKincaidGrade: number;
  gunningFogIndex: number;
  colemanLiauIndex: number;
  averageGrade: number;
  level: string;
}

export interface WritingStatistics {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  sentences: number;
  paragraphs: number;
  syllables: number;
  avgWordLength: number;
  avgSentenceLength: number;
  readingTimeMinutes: number;
  speakingTimeMinutes: number;
  uniqueWords: number;
  vocabularyDiversity: number;
}

export interface StyleAnalysis {
  adverbCount: number;
  adverbPercentage: number;
  weakVerbCount: number;
  passiveVoiceCount: number;
  clicheCount: number;
  sentenceLengths: number[];
  sentenceVariety: number; // std dev of sentence lengths
  paragraphLengths: number[];
}

export interface WritingReport {
  statistics: WritingStatistics;
  readability: ReadabilityScores;
  style: StyleAnalysis;
  issues: GrammarIssue[];
  timestamp: number;
}

// ── Helpers ──────────────────────────────────────────────────────────

function countSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length <= 2) return 1;

  let count = 0;
  const vowels = "aeiouy";
  let prevVowel = false;

  for (let i = 0; i < w.length; i++) {
    const isVowel = vowels.includes(w[i]);
    if (isVowel && !prevVowel) count++;
    prevVowel = isVowel;
  }

  if (w.endsWith("e") && !w.endsWith("le") && count > 1) count--;
  if (
    w.endsWith("ed") &&
    w.length > 3 &&
    !w.endsWith("ted") &&
    !w.endsWith("ded") &&
    count > 1
  )
    count--;

  return Math.max(1, count);
}

function splitSentences(text: string): string[] {
  return text
    .replace(/([.!?])\s+/g, "$1\n")
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function splitWords(text: string): string[] {
  return text
    .replace(/[^\w\s'-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 0 && !/^\d+$/.test(w));
}

function stdDev(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance =
    values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

// ── Public API ──────────────────────────────────────────────────────

/**
 * Check the given text and return an array of issues sorted by offset.
 * Backward-compatible with the original API.
 */
export function checkText(text: string): GrammarIssue[] {
  const issues: GrammarIssue[] = [];

  checkDoubleSpaces(text, issues);
  checkRepeatedWords(text, issues);
  checkPassiveVoice(text, issues);
  checkSentenceLength(text, issues);
  checkCommonMisspellings(text, issues);
  checkCommonGrammar(text, issues);
  checkDoubleNegatives(text, issues);
  checkCommaSplices(text, issues);
  checkMisplacedApostrophes(text, issues);
  checkSentenceFragments(text, issues);
  checkRedundantPhrases(text, issues);
  checkWordyPhrases(text, issues);
  checkDanglingModifiers(text, issues);
  checkAdverbOveruse(text, issues);
  checkWeakVerbs(text, issues);
  checkCliches(text, issues);

  // De-duplicate overlapping issues (keep the first one at each offset)
  issues.sort((a, b) => a.offset - b.offset);
  return deduplicateOverlapping(issues);
}

/**
 * Compute readability scores for the given text.
 */
export function computeReadability(text: string): ReadabilityScores {
  const sentences = splitSentences(text);
  const words = splitWords(text);
  const wordCount = Math.max(words.length, 1);
  const sentCount = Math.max(sentences.length, 1);

  let totalSyllables = 0;
  let polysyllabic = 0;
  const letters = text.replace(/[^a-zA-Z]/g, "").length;

  for (const w of words) {
    const s = countSyllables(w);
    totalSyllables += s;
    if (s >= 3) polysyllabic++;
  }

  const avgWordsPerSentence = wordCount / sentCount;
  const avgSyllablesPerWord = totalSyllables / wordCount;

  // Flesch Reading Ease (0-100, higher = easier)
  const fleschReadingEase = Math.max(
    0,
    Math.min(
      100,
      206.835 - 1.015 * avgWordsPerSentence - 84.6 * avgSyllablesPerWord
    )
  );

  // Flesch-Kincaid Grade Level
  const fleschKincaidGrade = Math.max(
    0,
    0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59
  );

  // Gunning Fog Index
  const pctComplex =
    wordCount > 0 ? (polysyllabic / wordCount) * 100 : 0;
  const gunningFogIndex = 0.4 * (avgWordsPerSentence + pctComplex);

  // Coleman-Liau Index
  const L = wordCount > 0 ? (letters / wordCount) * 100 : 0;
  const S = wordCount > 0 ? (sentCount / wordCount) * 100 : 0;
  const colemanLiauIndex = Math.max(0, 0.0588 * L - 0.296 * S - 15.8);

  const averageGrade =
    (fleschKincaidGrade + gunningFogIndex + colemanLiauIndex) / 3;

  let level = "N/A";
  const grade = Math.round(averageGrade);
  if (grade <= 5) level = "Elementary";
  else if (grade <= 8) level = `Grade ${grade}`;
  else if (grade <= 12) level = `Grade ${grade}`;
  else if (grade <= 16) level = "College";
  else level = "Graduate";

  return {
    fleschReadingEase: round2(fleschReadingEase),
    fleschKincaidGrade: round2(fleschKincaidGrade),
    gunningFogIndex: round2(gunningFogIndex),
    colemanLiauIndex: round2(colemanLiauIndex),
    averageGrade: round2(averageGrade),
    level,
  };
}

/**
 * Compute writing statistics.
 */
export function computeStatistics(text: string): WritingStatistics {
  const sentences = splitSentences(text);
  const words = splitWords(text);
  const sentCount = Math.max(sentences.length, 1);
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim().length > 0);

  let totalSyllables = 0;
  const wordSet = new Set<string>();
  const letterCount = text.replace(/[^a-zA-Z]/g, "").length;

  for (const w of words) {
    totalSyllables += countSyllables(w);
    wordSet.add(w.toLowerCase());
  }

  return {
    characters: text.length,
    charactersNoSpaces: text.replace(/\s/g, "").length,
    words: words.length,
    sentences: sentences.length,
    paragraphs: paragraphs.length,
    syllables: totalSyllables,
    avgWordLength: round2(words.length > 0 ? letterCount / words.length : 0),
    avgSentenceLength: round2(words.length / sentCount),
    readingTimeMinutes: Math.max(1, Math.ceil(words.length / 238)),
    speakingTimeMinutes: Math.max(1, Math.ceil(words.length / 150)),
    uniqueWords: wordSet.size,
    vocabularyDiversity: round2(
      words.length > 0 ? wordSet.size / words.length : 0
    ),
  };
}

/**
 * Analyze writing style.
 */
export function analyzeStyle(text: string): StyleAnalysis {
  const sentences = splitSentences(text);
  const words = splitWords(text);
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim().length > 0);

  // Adverb detection (words ending in -ly, excluding known non-adverbs)
  const nonAdverbs = new Set([
    "only", "early", "daily", "weekly", "monthly", "yearly", "family",
    "rally", "ally", "belly", "bully", "fly", "holy", "holy", "Italy",
    "jelly", "lily", "lonely", "lovely", "reply", "silly", "ugly",
    "supply", "apply", "multiply", "friendly", "likely", "unlikely",
    "scholarly", "ghostly", "costly",
  ]);
  let adverbCount = 0;
  for (const w of words) {
    const lower = w.toLowerCase();
    if (lower.endsWith("ly") && lower.length > 3 && !nonAdverbs.has(lower)) {
      adverbCount++;
    }
  }

  // Weak verbs
  const weakVerbSet = new Set([
    "is", "was", "were", "are", "am", "been", "being", "be",
    "has", "had", "have", "do", "does", "did", "get", "got",
    "make", "made", "go", "went", "gone",
  ]);
  let weakVerbCount = 0;
  for (const w of words) {
    if (weakVerbSet.has(w.toLowerCase())) weakVerbCount++;
  }

  // Passive voice count
  const passiveRe =
    /\b(?:am|is|are|was|were|been|being|be)\s+(?:\w+ly\s+)?(?:\w+ed|\w+en|\w+wn|\w+ught|\w+ung|\w+ade|\w+orn|built|cut|done|felt|found|gone|had|heard|held|kept|known|left|lost|made|meant|met|paid|put|read|run|said|seen|sent|set|shown|shut|spent|stood|taken|taught|thought|told|understood|won|written)\b/gi;
  const passiveMatches = text.match(passiveRe);
  const passiveVoiceCount = passiveMatches ? passiveMatches.length : 0;

  // Cliche count
  let clicheCount = 0;
  const lowerText = text.toLowerCase();
  for (const cliche of CLICHES) {
    if (lowerText.includes(cliche)) clicheCount++;
  }

  // Sentence lengths
  const sentenceLengths = sentences.map((s) => splitWords(s).length);
  const sentenceVariety = round2(stdDev(sentenceLengths));

  // Paragraph lengths (in sentences)
  const paragraphLengths = paragraphs.map(
    (p) => splitSentences(p).length
  );

  return {
    adverbCount,
    adverbPercentage: round2(
      words.length > 0 ? (adverbCount / words.length) * 100 : 0
    ),
    weakVerbCount,
    passiveVoiceCount,
    clicheCount,
    sentenceLengths,
    sentenceVariety,
    paragraphLengths,
  };
}

/**
 * Generate a full writing report.
 */
export function generateWritingReport(text: string): WritingReport {
  return {
    statistics: computeStatistics(text),
    readability: computeReadability(text),
    style: analyzeStyle(text),
    issues: checkText(text),
    timestamp: Date.now(),
  };
}

/**
 * Export report as JSON string.
 */
export function exportReportJSON(report: WritingReport): string {
  return JSON.stringify(report, null, 2);
}

/**
 * Export report as Markdown summary.
 */
export function exportReportMarkdown(report: WritingReport): string {
  const s = report.statistics;
  const r = report.readability;
  const st = report.style;
  const issues = report.issues;

  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;
  const suggestionCount = issues.filter((i) => i.severity === "suggestion").length;
  const styleCount = issues.filter((i) => i.severity === "style").length;

  let md = `# Writing Report\n\n`;
  md += `*Generated: ${new Date(report.timestamp).toLocaleString()}*\n\n`;

  md += `## Statistics\n\n`;
  md += `| Metric | Value |\n|--------|-------|\n`;
  md += `| Words | ${s.words} |\n`;
  md += `| Sentences | ${s.sentences} |\n`;
  md += `| Paragraphs | ${s.paragraphs} |\n`;
  md += `| Characters | ${s.characters} |\n`;
  md += `| Avg. Sentence Length | ${s.avgSentenceLength} words |\n`;
  md += `| Avg. Word Length | ${s.avgWordLength} chars |\n`;
  md += `| Reading Time | ${s.readingTimeMinutes} min |\n`;
  md += `| Vocabulary Diversity | ${(s.vocabularyDiversity * 100).toFixed(1)}% |\n`;
  md += `| Unique Words | ${s.uniqueWords} |\n\n`;

  md += `## Readability\n\n`;
  md += `| Formula | Score |\n|---------|-------|\n`;
  md += `| Flesch Reading Ease | ${r.fleschReadingEase} / 100 |\n`;
  md += `| Flesch-Kincaid Grade | ${r.fleschKincaidGrade} |\n`;
  md += `| Gunning Fog Index | ${r.gunningFogIndex} |\n`;
  md += `| Coleman-Liau Index | ${r.colemanLiauIndex} |\n`;
  md += `| Average Grade Level | ${r.averageGrade} (${r.level}) |\n\n`;

  md += `## Style\n\n`;
  md += `- Adverbs: ${st.adverbCount} (${st.adverbPercentage}% of words)${st.adverbPercentage > 5 ? " -- **overuse**" : ""}\n`;
  md += `- Weak verbs: ${st.weakVerbCount}\n`;
  md += `- Passive voice: ${st.passiveVoiceCount}\n`;
  md += `- Cliches: ${st.clicheCount}\n`;
  md += `- Sentence variety (std dev): ${st.sentenceVariety}\n\n`;

  md += `## Issues (${issues.length})\n\n`;
  md += `- Errors: ${errorCount}\n`;
  md += `- Warnings: ${warningCount}\n`;
  md += `- Suggestions: ${suggestionCount}\n`;
  md += `- Style: ${styleCount}\n\n`;

  if (issues.length > 0) {
    md += `| # | Severity | Rule | Message |\n|---|----------|------|---------|\n`;
    issues.slice(0, 50).forEach((issue, i) => {
      md += `| ${i + 1} | ${issue.severity} | ${issue.rule} | ${issue.message} |\n`;
    });
    if (issues.length > 50) {
      md += `\n*...and ${issues.length - 50} more issues.*\n`;
    }
  }

  return md;
}

// ── Internal Helpers ────────────────────────────────────────────────

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function deduplicateOverlapping(issues: GrammarIssue[]): GrammarIssue[] {
  const result: GrammarIssue[] = [];
  let lastEnd = -1;
  for (const issue of issues) {
    if (issue.offset >= lastEnd) {
      result.push(issue);
      lastEnd = issue.offset + issue.length;
    }
  }
  return result;
}

function pushIssue(
  issues: GrammarIssue[],
  type: GrammarIssue["type"],
  severity: IssueSeverity,
  message: string,
  offset: number,
  length: number,
  rule: string,
  suggestion?: string
): void {
  issues.push({ type, severity, message, offset, length, rule, suggestion });
}

// ── Rules ───────────────────────────────────────────────────────────

/** Detect multiple consecutive spaces */
function checkDoubleSpaces(text: string, issues: GrammarIssue[]): void {
  const re = / {2,}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    pushIssue(
      issues, "grammar", "warning",
      "Multiple consecutive spaces",
      m.index, m[0].length, "double-spaces", " "
    );
  }
}

/** Detect repeated words like "the the" */
function checkRepeatedWords(text: string, issues: GrammarIssue[]): void {
  const re = /\b(\w+)\s+\1\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const word = m[1].toLowerCase();
    if (INTENTIONAL_REPEATS.has(word)) continue;
    pushIssue(
      issues, "grammar", "error",
      `Repeated word: "${m[1]}"`,
      m.index, m[0].length, "repeated-word", m[1]
    );
  }
}

const INTENTIONAL_REPEATS = new Set([
  "had", "that", "do", "bye", "no", "so",
]);

/** Detect passive voice constructions */
function checkPassiveVoice(text: string, issues: GrammarIssue[]): void {
  const beVerbs = "(?:am|is|are|was|were|been|being|be)";
  const pastParticiple =
    "(?:\\w+ed|\\w+en|\\w+wn|\\w+ught|\\w+ung|\\w+ade|\\w+orn|built|cut|done|felt|found|gone|had|heard|held|kept|known|left|lost|made|meant|met|paid|put|read|run|said|seen|sent|set|shown|shut|spent|stood|taken|taught|thought|told|understood|won|written)";
  const re = new RegExp(
    `\\b${beVerbs}\\s+(?:\\w+ly\\s+)?${pastParticiple}\\b`,
    "gi"
  );

  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    pushIssue(
      issues, "style", "style",
      `Possible passive voice: "${m[0]}"`,
      m.index, m[0].length, "passive-voice"
    );
  }
}

/** Flag sentences that are too long (> 40 words) */
function checkSentenceLength(text: string, issues: GrammarIssue[]): void {
  const re = /[^.!?]+[.!?]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const sentence = m[0].trim();
    const wordCount = sentence.split(/\s+/).filter(Boolean).length;
    if (wordCount > 40) {
      pushIssue(
        issues, "style", "warning",
        `Long sentence (${wordCount} words). Consider splitting.`,
        m.index, m[0].length, "sentence-length"
      );
    }
  }
}

/** Common misspellings dictionary */
const MISSPELLINGS: Record<string, string> = {
  accomodate: "accommodate",
  acheive: "achieve",
  accross: "across",
  agressive: "aggressive",
  apparantly: "apparently",
  arguement: "argument",
  basicly: "basically",
  begining: "beginning",
  beleive: "believe",
  calender: "calendar",
  catagory: "category",
  cemetary: "cemetery",
  collegue: "colleague",
  comming: "coming",
  commited: "committed",
  concious: "conscious",
  definately: "definitely",
  dependant: "dependent",
  desparate: "desperate",
  develope: "develop",
  diffrence: "difference",
  dilema: "dilemma",
  dissapear: "disappear",
  dissapoint: "disappoint",
  embarass: "embarrass",
  enviroment: "environment",
  existance: "existence",
  fourty: "forty",
  freind: "friend",
  goverment: "government",
  grammer: "grammar",
  gaurd: "guard",
  harrass: "harass",
  immediatly: "immediately",
  independant: "independent",
  knowlege: "knowledge",
  libary: "library",
  lisence: "licence",
  manuever: "maneuver",
  misspell: "misspell",
  neccessary: "necessary",
  noticable: "noticeable",
  occassion: "occasion",
  occured: "occurred",
  occurence: "occurrence",
  offical: "official",
  parliment: "parliament",
  persistant: "persistent",
  posession: "possession",
  prefered: "preferred",
  priviledge: "privilege",
  pronounciation: "pronunciation",
  publically: "publicly",
  realy: "really",
  recieve: "receive",
  reccomend: "recommend",
  refered: "referred",
  relevent: "relevant",
  remeber: "remember",
  repitition: "repetition",
  resistence: "resistance",
  restuarant: "restaurant",
  rythm: "rhythm",
  seize: "seize",
  seperate: "separate",
  sergent: "sergeant",
  succesful: "successful",
  supercede: "supersede",
  suprise: "surprise",
  tendancy: "tendency",
  thier: "their",
  threshhold: "threshold",
  tommorow: "tomorrow",
  tounge: "tongue",
  truely: "truly",
  unforseen: "unforeseen",
  untill: "until",
  wierd: "weird",
  writting: "writing",
};

function checkCommonMisspellings(text: string, issues: GrammarIssue[]): void {
  const re = /\b[a-zA-Z]+\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const lower = m[0].toLowerCase();
    const correction = MISSPELLINGS[lower];
    if (correction) {
      pushIssue(
        issues, "spelling", "error",
        `Misspelling: "${m[0]}" -- did you mean "${correction}"?`,
        m.index, m[0].length, "misspelling", correction
      );
    }
  }
}

/** Common grammar patterns */
function checkCommonGrammar(text: string, issues: GrammarIssue[]): void {
  // Handle a/an with pronunciation exceptions to reduce false positives
  const articleRe = /\b(a|an)\s+([a-z][a-z-]*(?:'[a-z]+)?)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = articleRe.exec(text)) !== null) {
    const article = m[1].toLowerCase();
    const word = m[2].toLowerCase();
    const startsWithVowelLetter = /^[aeiou]/.test(word);
    const startsWithConsonantLetter = /^[^aeiou]/.test(word);

    // Common exceptions where the written vowel starts with a consonant sound (y/you or w/one)
    const aExceptions = /^(uni(vers|versity|corn|form|que|fy|on|ty|q)|use|user|ut(ensil|ility|opian)|ubiquit|eu(ro|rope)|one(?![a-z])|once|ouija)/;
    // Common exceptions where the written consonant starts with a vowel sound (silent h)
    const anExceptions = /^(honest|honor|honour|hour|heir|herb)/;

    const shouldBeAn = startsWithVowelLetter && !aExceptions.test(word);
    const shouldBeA = startsWithConsonantLetter && !anExceptions.test(word);

    if (article === 'a' && shouldBeAn) {
      pushIssue(
        issues, "grammar", "error",
        '"a" before a vowel sound -- use "an"',
        m.index, m[0].length, "article-vowel"
      );
    } else if (article === 'an' && shouldBeA) {
      pushIssue(
        issues, "grammar", "error",
        '"an" before a consonant sound -- use "a"',
        m.index, m[0].length, "article-consonant"
      );
    }
  }

  // Other common grammar/style patterns
  const rules: Array<{
    pattern: RegExp;
    message: string;
    suggestion?: string;
    type: GrammarIssue["type"];
    severity: IssueSeverity;
    rule: string;
  }> = [
    {
      pattern: /\b(could|would|should)\s+of\b/gi,
      message: 'Use "have" instead of "of"',
      type: "grammar",
      severity: "error",
      rule: "could-of",
    },
    {
      pattern: /\b(alot)\b/gi,
      message: '"alot" is not a word -- use "a lot"',
      suggestion: "a lot",
      type: "spelling",
      severity: "error",
      rule: "alot",
    },
    {
      pattern: /\b(irregardless)\b/gi,
      message: 'Use "regardless" instead of "irregardless"',
      suggestion: "regardless",
      type: "style",
      severity: "suggestion",
      rule: "irregardless",
    },
    {
      pattern:
        /\b(very)\s+(unique|dead|perfect|complete|empty|infinite|impossible)\b/gi,
      message: 'Absolute adjective -- cannot be modified by "very"',
      type: "style",
      severity: "suggestion",
      rule: "absolute-adjective",
    },
    {
      pattern: /\b(then)\b(?=\s+\w+er\b)/gi,
      message: 'Comparison context -- did you mean "than"?',
      type: "grammar",
      severity: "warning",
      rule: "then-than",
    },
  ];

  for (const rule of rules) {
    let m: RegExpExecArray | null;
    while ((m = rule.pattern.exec(text)) !== null) {
      pushIssue(
        issues, rule.type, rule.severity,
        rule.message, m.index, m[0].length, rule.rule, rule.suggestion
      );
    }
  }
}/** Double negatives */
function checkDoubleNegatives(text: string, issues: GrammarIssue[]): void {
  const negatives = [
    "not", "no", "never", "neither", "nobody", "nothing",
    "nowhere", "nor", "none", "hardly", "scarcely", "barely",
  ];
  const contractions = ["n't", "don't", "doesn't", "didn't", "won't", "can't", "couldn't", "wouldn't", "shouldn't", "hasn't", "haven't", "isn't", "aren't", "wasn't", "weren't"];

  const sentences = splitSentences(text);
  let offset = 0;

  for (const sent of sentences) {
    const lowerSent = sent.toLowerCase();
    let negCount = 0;

    for (const neg of negatives) {
      const re = new RegExp(`\\b${neg}\\b`, "gi");
      if (re.test(lowerSent)) negCount++;
    }
    for (const contr of contractions) {
      if (lowerSent.includes(contr)) negCount++;
    }

    if (negCount >= 2) {
      const sentStart = text.indexOf(sent, offset);
      if (sentStart >= 0) {
        pushIssue(
          issues, "grammar", "warning",
          "Possible double negative",
          sentStart, sent.length, "double-negative"
        );
      }
    }

    const sentIdx = text.indexOf(sent, offset);
    if (sentIdx >= 0) offset = sentIdx + sent.length;
  }
}

/** Comma splices: two independent clauses joined by just a comma */
function checkCommaSplices(text: string, issues: GrammarIssue[]): void {
  // Pattern: sentence part, <pronoun/subject> <verb> -- heuristic
  const re =
    /,\s+(I|you|he|she|it|we|they|this|that|these|those)\s+(is|are|was|were|has|have|had|will|would|can|could|shall|should|may|might|do|does|did)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    pushIssue(
      issues, "grammar", "warning",
      "Possible comma splice -- consider using a semicolon, period, or conjunction",
      m.index, m[0].length, "comma-splice"
    );
  }
}

/** Misplaced apostrophes: its/it's, your/you're, their/they're/there */
function checkMisplacedApostrophes(
  text: string,
  issues: GrammarIssue[]
): void {
  const rules: Array<{
    pattern: RegExp;
    message: string;
    rule: string;
  }> = [
    {
      pattern: /\b(its)\s+(a|an|the|going|not|been|only)\b/gi,
      message: 'Did you mean "it\'s" (it is)?',
      rule: "its-its",
    },
    {
      pattern: /\b(your)\s+(a|an|the|going|welcome|right|wrong|doing|being|not|very|so|too)\b/gi,
      message: 'Did you mean "you\'re" (you are)?',
      rule: "your-youre",
    },
    {
      pattern:
        /\b(their)\s+(is|was|are|were|has|have|going|doing|being|not)\b/gi,
      message: 'Did you mean "there" or "they\'re"?',
      rule: "their-there",
    },
    {
      pattern: /\b(who's)\s+(book|car|house|idea|fault|job|turn|name)\b/gi,
      message: 'Did you mean "whose" (possessive)?',
      rule: "whos-whose",
    },
  ];

  for (const rule of rules) {
    let m: RegExpExecArray | null;
    while ((m = rule.pattern.exec(text)) !== null) {
      pushIssue(
        issues, "grammar", "error",
        rule.message, m.index, m[0].length, rule.rule
      );
    }
  }
}

/** Sentence fragments (very short sentences without a verb) */
function checkSentenceFragments(
  text: string,
  issues: GrammarIssue[]
): void {
  const commonVerbs = new Set([
    "is", "are", "was", "were", "am", "be", "been", "being",
    "have", "has", "had", "do", "does", "did", "will", "would",
    "shall", "should", "may", "might", "can", "could", "must",
    "go", "goes", "went", "gone", "come", "came", "take", "took",
    "make", "made", "get", "got", "know", "knew", "think", "thought",
    "say", "said", "see", "saw", "want", "need", "use", "find",
    "give", "tell", "work", "call", "try", "ask", "seem", "feel",
    "leave", "put", "mean", "keep", "let", "begin", "show", "hear",
    "play", "run", "move", "live", "believe", "bring", "happen",
    "write", "provide", "sit", "stand", "lose", "pay", "meet",
    "include", "continue", "set", "learn", "change", "lead",
    "understand", "watch", "follow", "stop", "create", "speak",
    "read", "allow", "add", "spend", "grow", "open", "walk",
    "win", "offer", "remember", "love", "consider", "appear",
    "buy", "wait", "serve", "die", "send", "expect", "build",
    "stay", "fall", "cut", "reach", "kill", "remain",
  ]);

  // Also match common verb forms: -s, -ed, -ing
  const verbEndingRe = /\b\w+(ing|ed|es)\b/i;

  const re = /[^.!?]*[.!?]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const sentence = m[0].trim();
    const words = sentence.split(/\s+/).filter(Boolean);

    // Skip very short sentences that are exclamations or interjections
    if (words.length <= 2) continue;
    // Only check sentences of 3-7 words
    if (words.length > 7) continue;

    const hasVerb = words.some((w) => {
      const lower = w.toLowerCase().replace(/[^a-z]/g, "");
      return commonVerbs.has(lower) || verbEndingRe.test(w);
    });

    if (!hasVerb) {
      pushIssue(
        issues, "grammar", "suggestion",
        "Possible sentence fragment -- no verb detected",
        m.index, m[0].length, "sentence-fragment"
      );
    }
  }
}

/** Redundant phrases */
function checkRedundantPhrases(text: string, issues: GrammarIssue[]): void {
  const redundancies: Array<{ pattern: RegExp; message: string; suggestion: string }> = [
    { pattern: /\bATM machine\b/gi, message: '"ATM machine" is redundant (ATM = Automated Teller Machine)', suggestion: "ATM" },
    { pattern: /\bPIN number\b/gi, message: '"PIN number" is redundant (PIN = Personal Identification Number)', suggestion: "PIN" },
    { pattern: /\b12 noon\b/gi, message: '"12 noon" is redundant', suggestion: "noon" },
    { pattern: /\b12 midnight\b/gi, message: '"12 midnight" is redundant', suggestion: "midnight" },
    { pattern: /\bfree gift\b/gi, message: '"free gift" is redundant -- gifts are free by definition', suggestion: "gift" },
    { pattern: /\bpast history\b/gi, message: '"past history" is redundant', suggestion: "history" },
    { pattern: /\bfuture plans\b/gi, message: '"future plans" is redundant', suggestion: "plans" },
    { pattern: /\bend result\b/gi, message: '"end result" is redundant', suggestion: "result" },
    { pattern: /\bclose proximity\b/gi, message: '"close proximity" is redundant', suggestion: "proximity" },
    { pattern: /\beach and every\b/gi, message: '"each and every" is redundant', suggestion: "each" },
    { pattern: /\bfirst and foremost\b/gi, message: '"first and foremost" is redundant', suggestion: "first" },
    { pattern: /\babsolutely essential\b/gi, message: '"absolutely essential" is redundant', suggestion: "essential" },
    { pattern: /\bbasic fundamentals?\b/gi, message: '"basic fundamentals" is redundant', suggestion: "fundamentals" },
    { pattern: /\bbrief summary\b/gi, message: '"brief summary" is redundant', suggestion: "summary" },
    { pattern: /\bcombine together\b/gi, message: '"combine together" is redundant', suggestion: "combine" },
    { pattern: /\bconsensus of opinion\b/gi, message: '"consensus of opinion" is redundant', suggestion: "consensus" },
    { pattern: /\bcooperate together\b/gi, message: '"cooperate together" is redundant', suggestion: "cooperate" },
    { pattern: /\bcurrently being\b/gi, message: '"currently being" is often redundant', suggestion: "being" },
    { pattern: /\bexact same\b/gi, message: '"exact same" is redundant', suggestion: "same" },
    { pattern: /\bfinal outcome\b/gi, message: '"final outcome" is redundant', suggestion: "outcome" },
    { pattern: /\bjoin together\b/gi, message: '"join together" is redundant', suggestion: "join" },
    { pattern: /\bmutual cooperation\b/gi, message: '"mutual cooperation" is redundant', suggestion: "cooperation" },
    { pattern: /\bnew innovation\b/gi, message: '"new innovation" is redundant', suggestion: "innovation" },
    { pattern: /\bpersonal opinion\b/gi, message: '"personal opinion" is redundant', suggestion: "opinion" },
    { pattern: /\brevert back\b/gi, message: '"revert back" is redundant', suggestion: "revert" },
    { pattern: /\bsurround on all sides\b/gi, message: '"surround on all sides" is redundant', suggestion: "surround" },
    { pattern: /\bunexpected surprise\b/gi, message: '"unexpected surprise" is redundant', suggestion: "surprise" },
    { pattern: /\bvery unique\b/gi, message: '"very unique" -- "unique" is absolute', suggestion: "unique" },
    { pattern: /\badvance warning\b/gi, message: '"advance warning" is redundant', suggestion: "warning" },
    { pattern: /\badded bonus\b/gi, message: '"added bonus" is redundant', suggestion: "bonus" },
  ];

  for (const r of redundancies) {
    let m: RegExpExecArray | null;
    while ((m = r.pattern.exec(text)) !== null) {
      pushIssue(
        issues, "style", "suggestion",
        r.message, m.index, m[0].length, "redundant-phrase", r.suggestion
      );
    }
  }
}

/** Wordy phrases -> concise alternatives */
function checkWordyPhrases(text: string, issues: GrammarIssue[]): void {
  const wordyMap: Array<{ pattern: RegExp; suggestion: string }> = [
    { pattern: /\bat this point in time\b/gi, suggestion: "now" },
    { pattern: /\bat the present time\b/gi, suggestion: "now" },
    { pattern: /\bin the event that\b/gi, suggestion: "if" },
    { pattern: /\bin order to\b/gi, suggestion: "to" },
    { pattern: /\bdue to the fact that\b/gi, suggestion: "because" },
    { pattern: /\bin spite of the fact that\b/gi, suggestion: "although" },
    { pattern: /\bfor the purpose of\b/gi, suggestion: "to" },
    { pattern: /\bwith regard to\b/gi, suggestion: "about" },
    { pattern: /\bwith respect to\b/gi, suggestion: "about" },
    { pattern: /\bin the near future\b/gi, suggestion: "soon" },
    { pattern: /\ba large number of\b/gi, suggestion: "many" },
    { pattern: /\ba majority of\b/gi, suggestion: "most" },
    { pattern: /\bhas the ability to\b/gi, suggestion: "can" },
    { pattern: /\bis able to\b/gi, suggestion: "can" },
    { pattern: /\bin close proximity to\b/gi, suggestion: "near" },
    { pattern: /\bmake a decision\b/gi, suggestion: "decide" },
    { pattern: /\btake into consideration\b/gi, suggestion: "consider" },
    { pattern: /\bit is important to note that\b/gi, suggestion: "(omit)" },
    { pattern: /\bit should be noted that\b/gi, suggestion: "(omit)" },
    { pattern: /\bthe fact that\b/gi, suggestion: "that" },
    { pattern: /\bin light of\b/gi, suggestion: "because" },
    { pattern: /\bon a daily basis\b/gi, suggestion: "daily" },
    { pattern: /\bon a regular basis\b/gi, suggestion: "regularly" },
    { pattern: /\buntil such time as\b/gi, suggestion: "until" },
    { pattern: /\bneedless to say\b/gi, suggestion: "(omit)" },
    { pattern: /\bfor all intents and purposes\b/gi, suggestion: "effectively" },
    { pattern: /\bin the process of\b/gi, suggestion: "(omit or use -ing verb)" },
    { pattern: /\bas a matter of fact\b/gi, suggestion: "in fact" },
    { pattern: /\bin my opinion,? I think\b/gi, suggestion: "I think" },
    { pattern: /\bthe reason being\b/gi, suggestion: "because" },
    { pattern: /\bhas a tendency to\b/gi, suggestion: "tends to" },
    { pattern: /\bin the vicinity of\b/gi, suggestion: "near" },
    { pattern: /\bby means of\b/gi, suggestion: "by" },
    { pattern: /\bprior to\b/gi, suggestion: "before" },
    { pattern: /\bsubsequent to\b/gi, suggestion: "after" },
    { pattern: /\bin regard to\b/gi, suggestion: "about" },
    { pattern: /\bin reference to\b/gi, suggestion: "about" },
  ];

  for (const w of wordyMap) {
    let m: RegExpExecArray | null;
    while ((m = w.pattern.exec(text)) !== null) {
      pushIssue(
        issues, "style", "suggestion",
        `Wordy: "${m[0]}" -- consider "${w.suggestion}"`,
        m.index, m[0].length, "wordy-phrase", w.suggestion
      );
    }
  }
}

/** Dangling modifiers (heuristic: sentences starting with -ing participle phrase) */
function checkDanglingModifiers(text: string, issues: GrammarIssue[]): void {
  // Pattern: sentence starts with "-ing" word followed by comma, then the subject is not a person/pronoun
  const re = /(?:^|(?<=[.!?]\s))((?:[A-Z]\w+ing)\s[^,]{3,40}),\s+(it|the|this|that|these|those|a|an)\b/gm;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    pushIssue(
      issues, "grammar", "suggestion",
      "Possible dangling modifier -- ensure the subject follows the modifying phrase",
      m.index, m[0].length, "dangling-modifier"
    );
  }
}

/** Adverb overuse (flag individual adverbs if text has >5% adverbs) */
function checkAdverbOveruse(text: string, issues: GrammarIssue[]): void {
  const words = splitWords(text);
  if (words.length < 50) return; // Don't flag short texts

  const nonAdverbs = new Set([
    "only", "early", "daily", "weekly", "monthly", "yearly", "family",
    "rally", "ally", "belly", "bully", "fly", "holy", "Italy",
    "jelly", "lily", "lonely", "lovely", "reply", "silly", "ugly",
    "supply", "apply", "multiply", "friendly", "likely", "unlikely",
  ]);

  let adverbCount = 0;
  for (const w of words) {
    const lower = w.toLowerCase();
    if (lower.endsWith("ly") && lower.length > 3 && !nonAdverbs.has(lower)) {
      adverbCount++;
    }
  }

  const percentage = (adverbCount / words.length) * 100;
  if (percentage < 5) return;

  // Flag individual -ly adverbs
  const re = /\b(\w{4,}ly)\b/gi;
  let m: RegExpExecArray | null;
  let flagged = 0;
  while ((m = re.exec(text)) !== null && flagged < 10) {
    const lower = m[1].toLowerCase();
    if (!nonAdverbs.has(lower)) {
      pushIssue(
        issues, "style", "style",
        `Adverb "${m[1]}" -- consider a stronger verb instead`,
        m.index, m[1].length, "adverb-overuse"
      );
      flagged++;
    }
  }
}

/** Weak verb detection */
function checkWeakVerbs(text: string, issues: GrammarIssue[]): void {
  const words = splitWords(text);
  if (words.length < 50) return;

  const weakVerbs = new Set(["is", "was", "were", "are", "am", "been", "being", "be"]);
  let weakCount = 0;
  for (const w of words) {
    if (weakVerbs.has(w.toLowerCase())) weakCount++;
  }

  // Only flag if >10% of words are weak verbs
  const percentage = (weakCount / words.length) * 100;
  if (percentage < 10) return;

  // Flag first few occurrences
  const re = /\b(is|was|were|are|am|been|being)\b/gi;
  let m: RegExpExecArray | null;
  let flagged = 0;
  while ((m = re.exec(text)) !== null && flagged < 8) {
    pushIssue(
      issues, "style", "style",
      `Weak verb "${m[0]}" -- consider a stronger, more specific verb`,
      m.index, m[0].length, "weak-verb"
    );
    flagged++;
  }
}

/** Cliche detection */
function checkCliches(text: string, issues: GrammarIssue[]): void {
  const lowerText = text.toLowerCase();

  for (const cliche of CLICHES) {
    let idx = lowerText.indexOf(cliche);
    while (idx >= 0) {
      pushIssue(
        issues, "style", "style",
        `Cliche: "${cliche}" -- consider more original phrasing`,
        idx, cliche.length, "cliche"
      );
      idx = lowerText.indexOf(cliche, idx + cliche.length);
    }
  }
}

// ── Data ────────────────────────────────────────────────────────────

const CLICHES: string[] = [
  "a dime a dozen",
  "actions speak louder than words",
  "add insult to injury",
  "all that glitters is not gold",
  "at the end of the day",
  "back to square one",
  "barking up the wrong tree",
  "beat a dead horse",
  "better late than never",
  "between a rock and a hard place",
  "bite the bullet",
  "break the ice",
  "burning the midnight oil",
  "calm before the storm",
  "costs an arm and a leg",
  "cutting edge",
  "dark and stormy night",
  "easier said than done",
  "every cloud has a silver lining",
  "few and far between",
  "food for thought",
  "go the extra mile",
  "hit the nail on the head",
  "ignorance is bliss",
  "in the nick of time",
  "it goes without saying",
  "it takes two to tango",
  "keep your eyes peeled",
  "last but not least",
  "leave no stone unturned",
  "let the cat out of the bag",
  "light at the end of the tunnel",
  "low hanging fruit",
  "needless to say",
  "once in a blue moon",
  "on the same page",
  "par for the course",
  "play it by ear",
  "read between the lines",
  "raining cats and dogs",
  "right as rain",
  "the ball is in your court",
  "the tip of the iceberg",
  "think outside the box",
  "time is money",
  "to make a long story short",
  "under the weather",
  "whole nine yards",
  "with all due respect",
];
