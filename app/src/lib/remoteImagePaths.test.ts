import { describe, expect, it } from "vitest";
import { coverBlockedNotice, coverImageStyle } from "../components/RichEditor";
import { gateRemoteImagesForPrint } from "./printTab";

describe("remote image paths", () => {
  it("explains allowed covers that cannot load over HTTP", () => {
    expect(coverBlockedNotice("http://example.com/a.png", true)).toBe("Image from example.com cannot be shown here");
    expect(coverBlockedNotice("//host/a.png", true)).toBe("Image from host cannot be shown here");
    expect(coverBlockedNotice("https://example.com/a.png", true)).toBeNull();
    expect(coverBlockedNotice("http://example.com/a.png", false)).toBeNull();
  });

  it("gates cover image URLs", () => {
    expect(coverImageStyle("https://example.com/a.png", false).backgroundImage).toBeUndefined();
    expect(coverImageStyle("https://example.com/a.png", true).backgroundImage).toContain("https://example.com/a.png");
    expect(coverImageStyle("http://example.com/a.png", true).backgroundImage).toBeUndefined();
    expect(coverImageStyle("//host/a.png", true).backgroundImage).toBeUndefined();
    expect(coverImageStyle("data:image/png;base64,abc", false).backgroundImage).toContain("data:");
    expect(coverImageStyle("//host/a.png", true).backgroundImage).toBeUndefined();
    expect(coverImageStyle("javascript:alert(1)", true).backgroundImage).toBeUndefined();
  });

  it("gates print images", () => {
    expect(gateRemoteImagesForPrint('<img src="https://example.com/a.png">', false)).not.toContain("src=");
    expect(gateRemoteImagesForPrint('<img src="https://example.com/a.png">', true)).toContain("src=");
    expect(gateRemoteImagesForPrint('<img src="http://example.com/a.png">', true)).toBe('[image from example.com cannot be shown here]');
    expect(gateRemoteImagesForPrint('<img src="//host/a.png">', true)).toBe('[image from host cannot be shown here]');
    expect(gateRemoteImagesForPrint('<img src="data:image/png;base64,abc">', false)).toContain("src=");
    expect(gateRemoteImagesForPrint('<img src="//host/a.png">', true)).not.toContain("src=");
    expect(gateRemoteImagesForPrint('<img src="javascript:alert(1)">', true)).not.toContain("src=");
  });
});

describe("lead review: one classifier for every image path", () => {
  it("treats backslash and protocol-relative forms as remote in print and cover", async () => {
    const { gateRemoteImagesForPrint } = await import("./printTab");
    const { coverImageStyle } = await import("../components/RichEditor");
    for (const src of ["\\\\evil\\x.png", "//evil/x.png", " https://evil/x.png"]) {
      expect(gateRemoteImagesForPrint(`<img src="${src}">`, false)).not.toContain("<img");
      expect(coverImageStyle(src, false)).toEqual({});
    }
  });
  it("drops srcset, sizes and <source> in print", async () => {
    const { gateRemoteImagesForPrint } = await import("./printTab");
    const out = gateRemoteImagesForPrint('<picture><source srcset="https://evil/a.webp"><img src="data:image/png;base64,AAA" srcset="https://evil/b.png 2x" sizes="10px"></picture>', false);
    expect(out).not.toMatch(/srcset|sizes|<source|evil/);
    expect(out).toContain('src="data:image/png;base64,AAA"');
  });
});
