import { beforeEach, describe, expect, it, vi } from "vitest";

const { invokeMock, writeTextFileMock, textToDocxMock } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  writeTextFileMock: vi.fn(),
  textToDocxMock: vi.fn(async () => new Uint8Array([1, 2, 3]).buffer),
}));

vi.mock("./safeTauri", () => ({ invoke: invokeMock }));
vi.mock("./fs-bridge", () => ({ writeTextFile: writeTextFileMock }));
vi.mock("./docxUtils", () => ({ textToDocx: textToDocxMock, richToDocx: textToDocxMock }));
vi.mock("dompurify", () => ({ default: { sanitize: (html: string) => html } }));

import { exportDocx, exportHtml, exportMarkdown } from "./printTab";
import type { Settings, Tab } from "../types";

const tab = { title: "Notes", language: "markdown", content: "Hello" } as Tab;
const settings = {
  theme: "light", fontFamily: "sans-serif", fontSize: 16, lineHeight: 1.5,
  noteFontFamily: "sans-serif", noteFontSize: 16, defaultPageSize: "A4",
  defaultMarginTop: 1, defaultMarginBottom: 1, defaultMarginLeft: 1, defaultMarginRight: 1,
} as unknown as Settings; // partial fixture: only the fields the export path reads

describe("print exports use the confined save dialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invokeMock.mockResolvedValue("/approved/output");
  });

  it("saves DOCX bytes to the selected path", async () => {
    await exportDocx(tab);
    expect(invokeMock).toHaveBeenCalledWith("fs_pick_save_file", {
      defaultName: "Notes.docx", filters: [{ name: "Word Document", extensions: ["docx"] }],
    });
    expect(invokeMock).toHaveBeenCalledWith("fs_write_file_bytes", {
      path: "/approved/output", contents: [1, 2, 3],
    });
  });

  it("saves Markdown to the selected path", async () => {
    await exportMarkdown(tab);
    expect(invokeMock).toHaveBeenCalledWith("fs_pick_save_file", {
      defaultName: "Notes.md", filters: [{ name: "Markdown", extensions: ["md"] }],
    });
    expect(writeTextFileMock).toHaveBeenCalledWith("/approved/output", "Hello");
  });

  it("saves HTML to the selected path", async () => {
    await exportHtml(tab, settings);
    expect(invokeMock).toHaveBeenCalledWith("fs_pick_save_file", {
      defaultName: "Notes.html", filters: [{ name: "HTML Document", extensions: ["html"] }],
    });
    expect(writeTextFileMock).toHaveBeenCalledWith("/approved/output", expect.stringContaining("<body><p>Hello</p>"));
  });

  it("does not write when the save dialog is cancelled", async () => {
    invokeMock.mockResolvedValue(null);
    await exportDocx(tab);
    await exportMarkdown(tab);
    await exportHtml(tab, settings);
    expect(invokeMock).toHaveBeenCalledTimes(3);
    expect(writeTextFileMock).not.toHaveBeenCalled();
    expect(invokeMock).not.toHaveBeenCalledWith("fs_write_file_bytes", expect.anything());
  });

  it("does not import the Tauri filesystem plugin", async () => {
    const source = await import("node:fs/promises").then((fs) => fs.readFile(new URL("./printTab.ts", import.meta.url), "utf8"));
    expect(source).not.toContain("@tauri-apps/plugin-fs");
  });
});
