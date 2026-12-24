import { beforeEach, describe, expect, it, vi } from "vitest";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ invoke }));

import { extractPreview, loadLinkPreview } from "./linkPreview";

describe("link previews", () => {
  beforeEach(() => {
    invoke.mockReset();
  });

  it("reads Open Graph metadata and falls back to title and description tags", () => {
    expect(extractPreview('<meta property="og:title" content="Open Graph"><meta property="og:description" content="OG description"><title>Fallback</title>'))
      .toEqual({ title: "Open Graph", description: "OG description" });
    expect(extractPreview('<meta name="description" content="Meta description"><title>Fallback title</title>'))
      .toEqual({ title: "Fallback title", description: "Meta description" });
  });

  it("returns title markup as plain text with entities decoded", () => {
    expect(extractPreview('<meta property="og:title" content="&lt;b&gt;A &amp; B&lt;/b&gt;">').title).toBe("A & B");
  });

  it("fetches page text and the site's favicon through Tauri", async () => {
    invoke.mockImplementation(async (command: string) => command === "fetch_url" ? '<title>Example</title>' : "data:image/png;base64,abc");
    await expect(loadLinkPreview("https://example.com/path")).resolves.toEqual({ title: "Example", description: "", icon: "data:image/png;base64,abc" });
    expect(invoke).toHaveBeenNthCalledWith(1, "fetch_url", { url: "https://example.com/path" });
    expect(invoke).toHaveBeenNthCalledWith(2, "fetch_image", { url: "https://example.com/favicon.ico" });
  });

  it("uses a null icon when fetching the favicon fails", async () => {
    invoke.mockImplementation(async (command: string) => {
      if (command === "fetch_url") return "<title>Example</title>";
      throw new Error("icon unavailable");
    });
    await expect(loadLinkPreview("https://example.com")).resolves.toMatchObject({ icon: null });
  });

  it("contains no Google favicon endpoint", () => {
    expect(loadLinkPreview.toString()).not.toContain("google.com" + "/s2");
  });
});
