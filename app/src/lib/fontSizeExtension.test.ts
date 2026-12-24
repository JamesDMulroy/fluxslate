import { describe, expect, it } from "vitest";
import { renderFontSizeStyle } from "./fontSizeExtension";

describe("FontSize", () => {
  it("FontSize rejects CSS injection", () => {
    const style = renderFontSizeStyle("1px;background:url(x)");

    expect(style).not.toHaveProperty("background");
    expect(style).toEqual({});
  });
});
