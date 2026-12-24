import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { invokeMock, writeTextFileMock } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  writeTextFileMock: vi.fn(),
}));

vi.mock("./safeTauri", () => ({ invoke: invokeMock }));
vi.mock("./fs-bridge", () => ({ writeTextFile: writeTextFileMock }));
vi.mock("./docxUtils", () => ({ textToDocx: vi.fn(), richToDocx: vi.fn() }));
vi.mock("dompurify", () => ({ default: { sanitize: (html: string) => html } }));

import { exportHtml, printTab } from "./printTab";
import type { Settings, Tab } from "../types";

const USER_LINK = "https://example.org/x";
const settings = {
  theme: "light", fontFamily: "sans-serif", fontSize: 16, lineHeight: 1.5,
  noteFontFamily: "sans-serif", noteFontSize: 16, defaultPageSize: "A4",
  defaultMarginTop: 1, defaultMarginBottom: 1, defaultMarginLeft: 1, defaultMarginRight: 1,
} as unknown as Settings; // partial fixture: only the fields the print path reads

const mathTab = { id: "m", title: "Math", language: "latex", content: "E = mc^2" } as Tab;
const linkTab = { id: "l", title: "Link", language: "markdown", content: `[x](${USER_LINK})` } as Tab;

function urlsIn(html: string): string[] {
  // xmlns values are namespace identifiers, never fetched
  return html.replace(/\sxmlns(:\w+)?="[^"]*"/g, "").match(/https?:\/\/[^\s"'<>)]+/g) ?? [];
}

function expectOffline(html: string, allowed: string[]) {
  expect(urlsIn(html).filter((u) => !allowed.includes(u))).toEqual([]);
  expect(html).not.toMatch(/jsdelivr|cdn\./i);
  expect(html).not.toContain("@import");
  expect(html).not.toMatch(/<link[^>]+stylesheet/i);
}

describe("print and HTML export stay offline", () => {
  let printed: string[];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    invokeMock.mockResolvedValue("/approved/output");
    printed = [];
    const doc = { open() {}, close() {}, write: (h: string) => printed.push(h) };
    const iframe = {
      style: {}, contentDocument: doc, contentWindow: { print() {} }, parentNode: null, onload: null,
    };
    vi.stubGlobal("document", {
      createElement: () => iframe,
      body: { appendChild() {}, removeChild() {} },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("exportHtml references no remote stylesheet or font", async () => {
    await exportHtml(mathTab, settings);
    await exportHtml(linkTab, settings);
    const outputs = writeTextFileMock.mock.calls.map((c) => c[1] as string);
    expect(outputs).toHaveLength(2);
    expect(outputs[0]).toContain("katex");
    for (const html of outputs) expectOffline(html, [USER_LINK]);
    expect(outputs[1]).toContain(USER_LINK);
  });

  it("printTab references no remote stylesheet or font", () => {
    printTab(mathTab, settings);
    printTab(linkTab, settings);
    expect(printed).toHaveLength(2);
    expect(printed[0]).toContain("katex");
    for (const html of printed) expectOffline(html, [USER_LINK]);
    expect(printed[1]).toContain(USER_LINK);
  });
});
