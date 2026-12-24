import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

const read = (p: string) => readFileSync(resolve(__dirname, "..", "components", p), "utf8");

describe("FLD1: dead comment controls removed", () => {
  const toolbar = read("FormatToolbar.tsx");
  const editor = read("RichEditor.tsx");

  it("toolbar has no Add Comment control or Ctrl+Alt+M label", () => {
    expect(toolbar).not.toMatch(/Add Comment/i);
    expect(toolbar).not.toMatch(/Ctrl\+Alt\+M/i);
    expect(toolbar).not.toContain("fluxslate:add-comment");
  });

  it("editor has no highlight click handler that toggles the comments sidebar", () => {
    expect(editor).not.toContain("toggleCommentsSidebar");
    expect(editor).not.toContain("closest(\"[data-comment-id]\")");
    expect(editor).not.toContain("fluxslate:add-comment");
  });

  it("editor still registers the comments mark extension", () => {
    expect(editor).toMatch(/import \{ CommentMarkExtension \} from "..\/lib\/commentsExtension"/);
    expect(editor).toMatch(/^\s+CommentMarkExtension,$/m);
  });
});
