// encoding.ts — text encoding + line-ending detection/conversion helpers for the
// workspace file tabs. Pure functions (no Tauri, no DOM) so they stay unit-testable.

export type TextEncoding = "utf-8" | "utf-8-bom" | "utf-16le" | "utf-16be";
export type LineEnding = "CRLF" | "LF" | "CR";

export const ENCODING_LABELS: Record<TextEncoding, string> = {
  "utf-8": "UTF-8",
  "utf-8-bom": "UTF-8 with BOM",
  "utf-16le": "UTF-16 LE",
  "utf-16be": "UTF-16 BE",
};

export const LINE_ENDING_OPTIONS: LineEnding[] = ["CRLF", "LF", "CR"];
export const ENCODING_OPTIONS: TextEncoding[] = ["utf-8", "utf-8-bom", "utf-16le", "utf-16be"];

/** Sniff the byte-order mark; files without a BOM are treated as UTF-8. */
export const detectEncoding = (bytes: Uint8Array): TextEncoding => {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return "utf-8-bom";
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return "utf-16le";
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return "utf-16be";
  return "utf-8";
};

/** Decode raw file bytes, honoring any BOM. Returns the detected encoding label. */
export const decodeBytes = (bytes: Uint8Array): { text: string; encoding: TextEncoding } => {
  const encoding = detectEncoding(bytes);
  // TextDecoder strips the BOM by default (ignoreBOM: false), which is what we want.
  // fatal: malformed bytes must not silently become U+FFFD and get saved back to disk.
  const decoder = new TextDecoder(encoding === "utf-8-bom" ? "utf-8" : encoding, { fatal: true });
  try {
    return { text: decoder.decode(bytes), encoding };
  } catch {
    throw new Error(`Malformed input: the file is not valid ${ENCODING_LABELS[encoding]} text.`);
  }
};

const utf16Encode = (text: string, littleEndian: boolean): Uint8Array => {
  const out = new Uint8Array(2 + text.length * 2);
  out[0] = littleEndian ? 0xff : 0xfe;
  out[1] = littleEndian ? 0xfe : 0xff;
  let offset = 2;
  for (let i = 0; i < text.length; i++) {
    // charCodeAt yields UTF-16 code units, so surrogate pairs round-trip exactly.
    const unit = text.charCodeAt(i);
    out[offset++] = littleEndian ? unit & 0xff : unit >> 8;
    out[offset++] = littleEndian ? unit >> 8 : unit & 0xff;
  }
  return out;
};

/** Encode text to bytes for the given encoding, writing a BOM where applicable. */
export const encodeText = (text: string, encoding: TextEncoding): Uint8Array => {
  switch (encoding) {
    case "utf-8-bom": {
      const body = new TextEncoder().encode(text);
      const out = new Uint8Array(body.length + 3);
      out.set([0xef, 0xbb, 0xbf]);
      out.set(body, 3);
      return out;
    }
    case "utf-16le":
      return utf16Encode(text, true);
    case "utf-16be":
      return utf16Encode(text, false);
    default:
      return new TextEncoder().encode(text);
  }
};

/** First line terminator wins; null when the text has no line break at all. */
export const detectLineEnding = (text: string): LineEnding | null => {
  const match = /\r\n|\r|\n/.exec(text);
  if (!match) return null;
  return match[0] === "\r\n" ? "CRLF" : match[0] === "\r" ? "CR" : "LF";
};

/** Normalize every line break in `text` to the target style. */
export const applyLineEnding = (text: string, lineEnding: LineEnding): string => {
  const sequence = lineEnding === "CRLF" ? "\r\n" : lineEnding === "CR" ? "\r" : "\n";
  return text.replace(/\r\n|\r|\n/g, sequence);
};

/** Platform default for brand-new tabs: CRLF on Windows, LF everywhere else. */
export const defaultLineEnding = (): LineEnding =>
  typeof navigator !== "undefined" && /windows/i.test(navigator.userAgent) ? "CRLF" : "LF";
