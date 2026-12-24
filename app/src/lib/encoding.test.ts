import { describe, it, expect } from "vitest";
import {
  applyLineEnding,
  decodeBytes,
  defaultLineEnding,
  detectEncoding,
  detectLineEnding,
  encodeText,
} from "./encoding";

// Unit tests for the StatusBar encoding/line-ending helpers (detection, conversion,
// round-trip encode/decode). Pure byte/text transforms — no Tauri runtime needed.

const bytes = (...values: number[]) => new Uint8Array(values);
const utf8 = (text: string) => new TextEncoder().encode(text);

describe("detectEncoding", () => {
  it("detects UTF-8 with BOM", () => {
    expect(detectEncoding(bytes(0xef, 0xbb, 0xbf, 0x61))).toBe("utf-8-bom");
  });

  it("detects UTF-16 LE and BE by BOM", () => {
    expect(detectEncoding(bytes(0xff, 0xfe, 0x61, 0x00))).toBe("utf-16le");
    expect(detectEncoding(bytes(0xfe, 0xff, 0x00, 0x61))).toBe("utf-16be");
  });

  it("falls back to UTF-8 when there is no BOM", () => {
    expect(detectEncoding(utf8("plain text"))).toBe("utf-8");
    expect(detectEncoding(new Uint8Array(0))).toBe("utf-8");
  });

  it("does not mistake a lone leading 0xFF for a BOM", () => {
    expect(detectEncoding(bytes(0xff, 0x61))).toBe("utf-8");
  });
});

describe("decodeBytes", () => {
  it("decodes UTF-8 and strips the BOM from the text", () => {
    const { text, encoding } = decodeBytes(bytes(0xef, 0xbb, 0xbf, 0x68, 0x69));
    expect(encoding).toBe("utf-8-bom");
    expect(text).toBe("hi");
  });

  it("decodes UTF-16 LE", () => {
    // BOM + "hé" little-endian
    const { text, encoding } = decodeBytes(bytes(0xff, 0xfe, 0x68, 0x00, 0xe9, 0x00));
    expect(encoding).toBe("utf-16le");
    expect(text).toBe("hé");
  });

  it("decodes UTF-16 BE", () => {
    const { text, encoding } = decodeBytes(bytes(0xfe, 0xff, 0x00, 0x68, 0x00, 0xe9));
    expect(encoding).toBe("utf-16be");
    expect(text).toBe("hé");
  });
});

describe("round-trip encode/decode", () => {
  const sample = "ASCII, accents éü, CJK 中文, emoji 🎉\r\nsecond line\n";

  it.each(["utf-8", "utf-8-bom", "utf-16le", "utf-16be"] as const)("%s round-trips exactly", (enc) => {
    const encoded = encodeText(sample, enc);
    expect(detectEncoding(encoded)).toBe(enc);
    const { text, encoding } = decodeBytes(encoded);
    expect(encoding).toBe(enc);
    expect(text).toBe(sample);
  });

  it("writes a BOM only for the BOM encodings", () => {
    expect(Array.from(encodeText("a", "utf-8-bom").slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(Array.from(encodeText("a", "utf-16le").slice(0, 2))).toEqual([0xff, 0xfe]);
    expect(Array.from(encodeText("a", "utf-16be").slice(0, 2))).toEqual([0xfe, 0xff]);
    expect(encodeText("a", "utf-8")[0]).toBe(0x61);
  });
});

describe("detectLineEnding", () => {
  it("detects CRLF, LF, and CR", () => {
    expect(detectLineEnding("a\r\nb")).toBe("CRLF");
    expect(detectLineEnding("a\nb")).toBe("LF");
    expect(detectLineEnding("a\rb")).toBe("CR");
  });

  it("first terminator wins in mixed content", () => {
    expect(detectLineEnding("a\nb\r\nc")).toBe("LF");
    expect(detectLineEnding("a\r\nb\nc")).toBe("CRLF");
  });

  it("returns null when there is no line break", () => {
    expect(detectLineEnding("single line")).toBeNull();
    expect(detectLineEnding("")).toBeNull();
  });
});

describe("applyLineEnding", () => {
  const mixed = "one\r\ntwo\nthree\rfour";

  it("normalizes every break to the target style", () => {
    expect(applyLineEnding(mixed, "CRLF")).toBe("one\r\ntwo\r\nthree\r\nfour");
    expect(applyLineEnding(mixed, "LF")).toBe("one\ntwo\nthree\nfour");
    expect(applyLineEnding(mixed, "CR")).toBe("one\rtwo\rthree\rfour");
  });

  it("is idempotent and leaves break-free text untouched", () => {
    expect(applyLineEnding("a\nb", "LF")).toBe("a\nb");
    expect(applyLineEnding("no breaks", "CRLF")).toBe("no breaks");
  });
});

describe("defaultLineEnding", () => {
  it("returns a valid line-ending style", () => {
    expect(["CRLF", "LF"]).toContain(defaultLineEnding());
  });
});
