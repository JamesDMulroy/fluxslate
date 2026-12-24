/**
 * Pure cross-file search matching for the Find-in-files panel.
 *
 * Kept free of React / Tauri so it is unit-testable in the node vitest env. The
 * panel feeds it an already-loaded corpus of {path, content} (open-tab content
 * for open files, confined-fs reads for the rest) and renders the grouped
 * results. Matching mirrors FindReplaceBar's semantics (case-sensitive +
 * whole-word toggles) so the two find surfaces behave identically.
 */

export interface SearchOptions {
  caseSensitive?: boolean;
  wholeWord?: boolean;
}

export interface FileMatch {
  /** 1-based line number of the match start. */
  line: number;
  /** 1-based column (character) of the match start within its line. */
  column: number;
  /** The full source line the match sits on (for the result snippet). */
  lineText: string;
  /** Character offset of the match start within the whole file. */
  start: number;
  /** Character offset (exclusive) of the match end within the whole file. */
  end: number;
  /** 0-based index of this match among all matches in the file (for jump). */
  index: number;
}

export interface FileSearchResult {
  path: string;
  matches: FileMatch[];
}

export interface CorpusFile {
  path: string;
  content: string;
}

/** Files above this many bytes are skipped — a sane cap so search stays snappy. */
export const MAX_SEARCH_BYTES = 512 * 1024;

/** Extensions that are never text; skipped before any read/scan. */
const BINARY_EXTENSIONS = new Set([
  "png", "jpg", "jpeg", "gif", "webp", "bmp", "ico", "svgz", "tif", "tiff",
  "pdf", "zip", "gz", "tar", "rar", "7z", "exe", "dll", "so", "dylib", "bin",
  "woff", "woff2", "ttf", "otf", "eot", "mp3", "mp4", "wav", "ogg", "flac",
  "mov", "avi", "mkv", "webm", "class", "wasm", "psd", "sqlite", "db",
]);

const extensionOf = (path: string): string => {
  const name = path.split("/").pop() ?? path;
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
};

/** True for paths whose extension marks them as non-text (skip without reading). */
export const looksBinaryPath = (path: string): boolean => BINARY_EXTENSIONS.has(extensionOf(path));

/** A NUL byte, written without a literal control character in the source. */
const NUL = String.fromCharCode(0);

/** True when the content contains a NUL byte — a robust binary sniff for read text. */
export const isProbablyBinary = (content: string): boolean => content.includes(NUL);

const isWordChar = (ch: string | undefined): boolean => !!ch && /\w/.test(ch);

/**
 * Find every occurrence of `query` in `content`, returning per-match line,
 * column and offsets. Overlapping is disallowed (search resumes after the
 * match start + 1, matching FindReplaceBar). Empty query yields no matches.
 */
export function searchInText(content: string, query: string, opts: SearchOptions = {}): FileMatch[] {
  if (!query) return [];
  const { caseSensitive = false, wholeWord = false } = opts;
  const haystack = caseSensitive ? content : content.toLowerCase();
  const needle = caseSensitive ? query : query.toLowerCase();
  const matches: FileMatch[] = [];

  // Precompute line-start offsets so a match offset maps to line/column cheaply.
  const lineStarts: number[] = [0];
  for (let i = 0; i < content.length; i++) {
    if (content[i] === "\n") lineStarts.push(i + 1);
  }

  const lineIndexOf = (offset: number): number => {
    // Binary search for the greatest lineStart <= offset.
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (lineStarts[mid] <= offset) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };

  const lineTextAt = (lineIdx: number): string => {
    const from = lineStarts[lineIdx];
    const to = lineIdx + 1 < lineStarts.length ? lineStarts[lineIdx + 1] - 1 : content.length;
    return content.slice(from, to).replace(/\r$/, "");
  };

  let from = 0;
  let index = 0;
  while (from <= haystack.length) {
    const at = haystack.indexOf(needle, from);
    if (at === -1) break;
    if (wholeWord) {
      const before = at > 0 ? content[at - 1] : undefined;
      const after = at + needle.length < content.length ? content[at + needle.length] : undefined;
      if (isWordChar(before) || isWordChar(after)) {
        from = at + 1;
        continue;
      }
    }
    const lineIdx = lineIndexOf(at);
    matches.push({
      line: lineIdx + 1,
      column: at - lineStarts[lineIdx] + 1,
      lineText: lineTextAt(lineIdx),
      start: at,
      end: at + query.length,
      index: index++,
    });
    from = at + 1;
  }

  return matches;
}

/**
 * Search a whole corpus, returning one grouped result per file that has at
 * least one match. Files are returned in the order supplied; binary/oversize
 * files are the caller's responsibility to exclude, but we defensively skip a
 * NUL-containing blob here too so a mis-typed corpus never yields garbage rows.
 */
export function searchInFiles(files: CorpusFile[], query: string, opts: SearchOptions = {}): FileSearchResult[] {
  if (!query) return [];
  const out: FileSearchResult[] = [];
  for (const file of files) {
    if (isProbablyBinary(file.content)) continue;
    const matches = searchInText(file.content, query, opts);
    if (matches.length > 0) out.push({ path: file.path, matches });
  }
  return out;
}

/** Total match count across a grouped result set (for the summary line). */
export function totalMatches(results: FileSearchResult[]): number {
  return results.reduce((sum, r) => sum + r.matches.length, 0);
}
