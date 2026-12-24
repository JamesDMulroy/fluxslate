import { afterEach, describe, expect, it, vi } from "vitest";
import { htmlToPlainText } from "./docxUtils";

describe("htmlToPlainText", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reads text without creating a live DOM element for linked images", () => {
    vi.stubGlobal(
      "DOMParser",
      class {
        parseFromString(html: string) {
          expect(html).toContain('<img src="https://example.com/x.png">');
          return { body: { textContent: "BeforeAfter" } };
        }
      }
    );
    vi.stubGlobal("document", {
      createElement: () => {
        throw new Error("Must not create a live element");
      },
    });

    expect(htmlToPlainText('Before<img src="https://example.com/x.png">After')).toBe(
      "BeforeAfter"
    );
  });
});
