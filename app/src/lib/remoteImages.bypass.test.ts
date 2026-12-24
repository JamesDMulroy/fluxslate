import { describe, expect, it } from "vitest";
import { imageViewAttrs, isRemoteSrc } from "./remoteImages";

describe("remote image URL gate bypasses", () => {
  it("blocks remote and normalized network URLs until allowed", () => {
    const urls = [
      "//host/x.png",
      "HTTPS://Host/x.png",
      "  https://h/x.png",
      "\thttps://h/x.png",
      "\nhttps://h/x.png",
      "\\\\host\\x.png",
      "https:\\\\host\\x.png",
      "http://h/x.png",
    ];
    // Resolve to https, so an allowed document shows them.
    const https = new Set(["HTTPS://Host/x.png", "  https://h/x.png", "\thttps://h/x.png", "\nhttps://h/x.png", "https:\\\\host\\x.png"]);
    for (const src of urls) {
      expect(isRemoteSrc(src), src).toBe(true);
      expect(imageViewAttrs(src, false), src).not.toHaveProperty("src");
      expect(imageViewAttrs(src, false)["data-remote-blocked"], src).toBe("true");
      if (https.has(src)) expect(imageViewAttrs(src, true), src).toHaveProperty("src");
    }
  });

  // PV2 (lead decision, 0.3.0): http never renders, even in an allowed document. "//host" and "\\host"
  // resolve to http from the app origin, so they stay blocked too.
  it("never renders an http image, even when the document allows remote images", () => {
    for (const src of ["http://h/x.png", "//host/x.png", "\\\\host\\x.png", "HTTP://H/x.png"]) {
      expect(imageViewAttrs(src, true), src).not.toHaveProperty("src");
      expect(imageViewAttrs(src, true)["data-remote-blocked"], src).toBe("true");
    }
  });

  it("keeps data and blob URLs local", () => {
    expect(isRemoteSrc("data:image/png;base64,AAA")).toBe(false);
    expect(imageViewAttrs("data:image/png;base64,AAA", false)).toEqual({ src: "data:image/png;base64,AAA" });
    expect(imageViewAttrs("blob:", false)).toEqual({ src: "blob:" });
  });

  it("rejects executable and file URLs", () => {
    for (const src of ["javascript:alert(1)", "file:///C:/x.png"]) {
      expect(imageViewAttrs(src, true), src).not.toHaveProperty("src");
      expect(imageViewAttrs(src, true)["data-remote-blocked"], src).toBe("true");
    }
  });
});
