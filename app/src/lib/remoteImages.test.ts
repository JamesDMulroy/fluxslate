import { beforeEach, describe, expect, it } from "vitest";
import { allowRemoteFor, imageViewAttrs, isRemoteAllowedFor, isRemoteSrc, setAlwaysLoadRemote } from "./remoteImages";

const values = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => values.set(key, value),
} });

describe("remote image privacy policy", () => {
  beforeEach(() => values.clear());

  it("blocks remote image src until allowed for the document", () => {
    const src = "https://images.example.test/picture.png";
    expect(imageViewAttrs(src, false)).toEqual({ "data-remote-host": "images.example.test", "data-remote-blocked": "true" });
    expect(imageViewAttrs(src, isRemoteAllowedFor("doc-1"))).not.toHaveProperty("src");
    allowRemoteFor("doc-1");
    expect(imageViewAttrs(src, isRemoteAllowedFor("doc-1"))).toEqual({ src });
  });

  it("honors always-load and keeps local sources", () => {
    setAlwaysLoadRemote(true);
    expect(imageViewAttrs("https://example.test/a.png", isRemoteAllowedFor("other"))).toEqual({ src: "https://example.test/a.png" });
    // PV2: http never renders, even with always-load on.
    expect(imageViewAttrs("http://example.test/a.png", isRemoteAllowedFor("other"))).toEqual({ "data-remote-host": "example.test", "data-remote-blocked": "true" });
    expect(imageViewAttrs("data:image/png;base64,abc", false)).toEqual({ src: "data:image/png;base64,abc" });
    expect(imageViewAttrs("./images/a.png", false)).toEqual({ src: "./images/a.png" });
  });

  it("recognizes only HTTP(S) URLs and treats corrupt policy as disallowed", () => {
    expect(isRemoteSrc("https://example.test/a")).toBe(true);
    expect(isRemoteSrc("http://example.test/a")).toBe(true);
    expect(isRemoteSrc("data:image/png,x")).toBe(false);
    expect(isRemoteSrc("blob:https://example.test/id")).toBe(false);
    expect(isRemoteSrc("relative.png")).toBe(false);
    expect(isRemoteSrc("file:///image.png")).toBe(false);
    values.set("fluxslate-remote-images", "not-json");
    expect(isRemoteAllowedFor("doc-1")).toBe(false);
    expect(imageViewAttrs("https://example.test/a", isRemoteAllowedFor("doc-1"))).not.toHaveProperty("src");
  });
});
