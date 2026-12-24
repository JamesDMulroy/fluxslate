import { afterEach, describe, expect, it, vi } from "vitest";
import { allowRemoteFor, imageViewAttrs, readRemoteDocKey, remoteImagePlaceholder } from "./remoteImages";

const storage = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => storage.set(key, value),
});

afterEach(() => storage.clear());

describe("remote image view", () => {
  it("preserves stock image title, width, and height", () => {
    expect(imageViewAttrs("https://example.com/a.png", true, { title: "Cover", width: 320, height: 180 })).toEqual({
      src: "https://example.com/a.png", title: "Cover", width: "320", height: "180",
    });
  });

  it("explains that http images cannot be shown and offers no button", () => {
    expect(remoteImagePlaceholder("http://example.com/a.png")).toEqual({
      text: "Image from example.com uses http and cannot be shown", showButton: false, host: "example.com",
    });
  });

  it("keeps no more than 500 remembered documents with the newest last", () => {
    for (let i = 0; i < 501; i++) allowRemoteFor(`doc-${i}`);
    const policy = JSON.parse(storage.get("fluxslate-remote-images")!);
    expect(policy.docs).toHaveLength(500);
    expect(policy.docs.at(-1)).toBe("doc-500");
    expect(policy.docs[0]).toBe("doc-1");
  });

  it("reads the document key from the getter when rendered", () => {
    let current = "untitled";
    const getter = vi.fn(() => current);
    expect(readRemoteDocKey(getter)).toBe("untitled");
    current = "saved-file.fxd";
    expect(readRemoteDocKey(getter)).toBe("saved-file.fxd");
    expect(getter).toHaveBeenCalledTimes(2);
  });
});
