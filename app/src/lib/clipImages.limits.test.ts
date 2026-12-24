import { beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { inlineClipImages } from "./clipImages";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const mockedInvoke = vi.mocked(invoke);

describe("inlineClipImages limits and cleanup", () => {
  beforeEach(() => {
    mockedInvoke.mockReset();
  });

  it("inlines at most 50 images and notes the remaining 10", async () => {
    mockedInvoke.mockResolvedValue("data:image/png;base64,AA==");
    const html = Array.from({ length: 60 }, (_, i) => `<img src="https://example.com/${i}.png">`).join("");

    const result = await inlineClipImages(html, { allowRemote: true });

    expect(mockedInvoke).toHaveBeenCalledTimes(50);
    expect((result.html.match(/src="data:image\/png;base64,AA=="/g) ?? [])).toHaveLength(50);
    expect(result.failed).toBe(10);
    expect((result.html.match(/Image not saved in the document/g) ?? [])).toHaveLength(10);
  });

  it("keeps no more than four image fetches in flight", async () => {
    const pending: Array<(value: string) => void> = [];
    let started = 0;
    let inFlight = 0;
    let maxInFlight = 0;
    mockedInvoke.mockImplementation(() => new Promise<string>((resolve) => {
      started += 1;
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      pending.push((value) => { inFlight -= 1; resolve(value); });
    }));
    const html = Array.from({ length: 12 }, (_, i) => `<img src="https://example.com/${i}.png">`).join("");
    const work = inlineClipImages(html, { allowRemote: true });

    while (pending.length < 4) await Promise.resolve();
    expect(maxInFlight).toBe(4);
    while (started < 12 || inFlight > 0) {
      if (pending.length > 0) {
        pending.shift()!("data:image/png;base64,AA==");
      } else {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      expect(maxInFlight).toBeLessThanOrEqual(4);
    }
    await work;
    expect(maxInFlight).toBe(4);
  });

  it("removes srcset, sizes, and picture source elements", async () => {
    mockedInvoke.mockResolvedValue("data:image/png;base64,AA==");
    const result = await inlineClipImages(
      '<picture><source srcset="https://remote.test/a.webp"><img src="https://remote.test/a.png" srcset="https://remote.test/b.png 2x" sizes="100vw"></picture>', { allowRemote: true },
    );

    expect(result.html).not.toMatch(/\bsrcset\s*=|\bsizes\s*=|<source\b/i);
    expect(result.html).toContain('src="data:image/png;base64,AA=="');
  });
});
