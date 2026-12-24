import { describe, expect, it } from "vitest";
import { richEditorJsonFallback } from "../components/RichEditor";

describe("RichEditor", () => {
  it("json fallback escapes text", () => {
    const content = "x <img src=https://e/x> & a<b";
    const html = richEditorJsonFallback(content);

    expect(html).toContain("&lt;img src=https://e/x&gt;");
    expect(html).toContain("&amp;");
    expect(html).toContain("a&lt;b");
    expect(html).not.toContain("<img");
  });
});
