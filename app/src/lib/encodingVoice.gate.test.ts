import { describe, it, expect } from "vitest";
import { decodeBytes } from "./encoding";
import { autoPunctuate } from "./voiceTyping";

describe("FLG3 gate", () => {
  it("3113: malformed bytes raise a clear malformed-input error instead of U+FFFD text", () => {
    // 0xC3 0x28 is an invalid UTF-8 sequence.
    expect(() => decodeBytes(new Uint8Array([0x68, 0xc3, 0x28]))).toThrow(/malformed input/i);
    // Lone high surrogate in UTF-16 LE (BOM + 0xD800) is malformed too.
    expect(() => decodeBytes(new Uint8Array([0xff, 0xfe, 0x00, 0xd8]))).toThrow(/malformed input/i);
  });

  it("3171: autoPunctuate adds a period when terminal punctuation is missing", () => {
    expect(autoPunctuate("hello world")).toBe("Hello world.");
    expect(autoPunctuate("  is it ready?  ")).toBe("Is it ready?");
    expect(autoPunctuate("wow!")).toBe("Wow!");
    expect(autoPunctuate("done.")).toBe("Done.");
    expect(autoPunctuate("")).toBe("");
  });
});
