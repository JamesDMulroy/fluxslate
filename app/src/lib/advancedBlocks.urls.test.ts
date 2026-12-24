import { describe, expect, it } from "vitest";
import { safeEmbedUrl, safeLinkUrl } from "./advancedBlocks";

describe("safeEmbedUrl", () => {
  it("keeps an https address on the allowed list", () => {
    expect(safeEmbedUrl("https://www.youtube.com/embed/abc")).toBe("https://www.youtube.com/embed/abc");
    expect(safeEmbedUrl("https://player.vimeo.com/video/1")).toBe("https://player.vimeo.com/video/1");
  });

  it("rejects other hosts, other schemes and non-text values", () => {
    expect(safeEmbedUrl("https://example.com/embed")).toBeNull();
    expect(safeEmbedUrl("https://youtube.com.example.com/x")).toBeNull();
    expect(safeEmbedUrl("http://www.youtube.com/embed/abc")).toBeNull();
    expect(safeEmbedUrl("javascript:alert(1)")).toBeNull();
    expect(safeEmbedUrl("data:text/html,x")).toBeNull();
    expect(safeEmbedUrl("not an address")).toBeNull();
    expect(safeEmbedUrl(undefined)).toBeNull();
    expect(safeEmbedUrl(5)).toBeNull();
  });
});

describe("safeLinkUrl", () => {
  it("keeps http and https addresses", () => {
    expect(safeLinkUrl("https://example.com/a")).toBe("https://example.com/a");
    expect(safeLinkUrl("http://example.com/a")).toBe("http://example.com/a");
  });

  it("rejects other schemes and non-text values", () => {
    expect(safeLinkUrl("javascript:alert(1)")).toBeNull();
    expect(safeLinkUrl("file:///C:/x")).toBeNull();
    expect(safeLinkUrl("data:text/html,x")).toBeNull();
    expect(safeLinkUrl("")).toBeNull();
    expect(safeLinkUrl(null)).toBeNull();
  });
});
