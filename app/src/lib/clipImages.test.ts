import { beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { inlineClipImages } from "./clipImages";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

describe("inlineClipImages", () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
    vi.stubGlobal("fetch", vi.fn(() => { throw new Error("fetch must not be used"); }));
  });

  it("inlines a successful image through the Rust command", async () => {
    vi.mocked(invoke).mockResolvedValue("data:image/png;base64,AAAA");
    const result = await inlineClipImages('<p><img src="https://example.com/a.png"></p>', { allowRemote: true });
    expect(result.html).toContain('src="data:image/png;base64,AAAA"');
    expect(result.failed).toBe(0);
    expect(invoke).toHaveBeenCalledWith("fetch_image", { url: "https://example.com/a.png" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("preserves and annotates an image when fetching rejects", async () => {
    vi.mocked(invoke).mockRejectedValue(new Error("no image"));
    const result = await inlineClipImages('<img src="https://example.com/a.png">', { allowRemote: true });
    expect(result.html).toContain('src="https://example.com/a.png" data-not-saved="true">');
    expect(result.html).toContain('<span class="clip-image-note">Image not saved in the document</span>');
    expect(result.failed).toBe(1);
  });

  it("stops inlining when the total data URL length reaches the cap", async () => {
    vi.mocked(invoke).mockResolvedValueOnce("data:one").mockResolvedValueOnce("data:two");
    const result = await inlineClipImages('<img src="https://example.com/1"><img src="https://example.com/2">', { maxTotalBytes: 8, allowRemote: true });
    expect(result.html).toContain('src="data:one"');
    expect(result.html).toContain('src="https://example.com/2" data-not-saved="true"');
    expect(result.failed).toBe(1);
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it("leaves non-http sources untouched", async () => {
    const html = '<img src="data:image/png;base64,AA"><img src="blob:local-id">';
    const result = await inlineClipImages(html);
    expect(result.html).toBe(html);
    expect(result.failed).toBe(0);
    expect(invoke).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  // PV1 (privacy, lead): pasted web content fetches remote images only for a document that allows them,
  // and never over http.
  it("fetches nothing when the document does not allow remote images", async () => {
    const html = '<img src="https://example.com/a.png">';
    const result = await inlineClipImages(html);
    expect(invoke).not.toHaveBeenCalled();
    expect(result.html).toBe(html);
    expect(result.failed).toBe(0);
  });

  it("never fetches an http image, even when allowed", async () => {
    vi.mocked(invoke).mockResolvedValue("data:x");
    const html = '<img src="http://example.com/a.png">';
    const result = await inlineClipImages(html, { allowRemote: true });
    expect(invoke).not.toHaveBeenCalled();
    expect(result.html).toBe(html);
  });
});
