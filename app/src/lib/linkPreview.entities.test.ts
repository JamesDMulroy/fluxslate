import { describe, expect, it } from "vitest";
import { extractPreview } from "./linkPreview";

describe("link preview entity decoding", () => {
  it("keeps invalid numeric entities unchanged", () => {
    expect(extractPreview('<title>&#x110000; &#xD800;</title>').title).toBe("&#x110000; &#xD800;");
  });

  it("decodes valid numeric and named entities", () => {
    expect(extractPreview('<title>&#x1F600; &amp;</title>').title).toBe("😀 &");
  });

  it("does not throw when a title contains invalid numeric entities", () => {
    expect(() => extractPreview('<title>Title &#x110000; &#xD800;</title>')).not.toThrow();
  });
});
