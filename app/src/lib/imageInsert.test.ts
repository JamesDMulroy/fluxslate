import { describe, expect, it } from "vitest";
import { isOversizedImage } from "../components/RichEditor";

describe("RichEditor drop rejects oversized image", () => {
  it("rejects a 10 MB image before it can be inserted", () => {
    const file = { size: 10 * 1024 * 1024 } as File;
    expect(isOversizedImage(file)).toBe(true);
  });
});
