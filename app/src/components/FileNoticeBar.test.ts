import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileNoticeActionLabel } from "./FileNoticeBar";

describe("file notice", () => {
  it("offers the matching one-click recovery", () => {
    expect(fileNoticeActionLabel("open-file")).toBe("Open file…");
    expect(fileNoticeActionLabel("save-as")).toBe("Save as…");
  });
  it("is mounted at the top of the app, so a refused file is never silent", () => {
    const app = readFileSync(join(process.cwd(), "src/App.tsx"), "utf8");
    expect(app).toContain("<FileNoticeBar />");
  });
});
