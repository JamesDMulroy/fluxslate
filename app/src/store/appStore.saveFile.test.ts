import { beforeEach, describe, expect, it, vi } from "vitest";

const { invoke, writeTextFile } = vi.hoisted(() => ({
  invoke: vi.fn(),
  writeTextFile: vi.fn(),
}));

vi.mock("../lib/safeTauri", () => ({ invoke, isTauri: () => true }));
vi.mock("../lib/fs-bridge", () => ({
  readTextFile: vi.fn(),
  writeTextFile,
}));
vi.mock("../lib/persistence", () => ({
  persistTabs: vi.fn(),
  persistSettings: vi.fn(),
  persistRecentFiles: vi.fn(),
  persistClosedTabs: vi.fn(),
  persistAutomationState: vi.fn(),
  persistOrganizationState: vi.fn(),
  persistProjectState: vi.fn(),
  loadPersistedState: vi.fn(),
  setPersistRefusedHandler: vi.fn(),
}));

import { useAppStore } from "./appStore";

const makeTab = (overrides: Record<string, unknown> = {}) => ({
  id: "tab-1",
  title: "Note",
  filePath: "C:/docs/note.txt",
  content: "new content",
  savedContent: "old content",
  language: "text",
  viewMode: "edit",
  cursorLine: 1,
  cursorCol: 1,
  docMode: "note",
  ...overrides,
});

describe("appStore file saving", () => {
  beforeEach(() => {
    invoke.mockReset();
    writeTextFile.mockReset();
    useAppStore.setState({
      tabs: [makeTab()],
      activeTabId: "tab-1",
      recentFiles: [],
      fileNotice: null,
      formatWarning: null,
    } as never);
  });

  it("saves an existing file through the confined fs bridge", async () => {
    writeTextFile.mockImplementation(async (path: string, contents: string) => {
      await invoke("fs_write_file", { path, contents });
    });

    await useAppStore.getState().saveFile("tab-1");

    expect(invoke).toHaveBeenCalledWith("fs_write_file", {
      path: "C:/docs/note.txt",
      contents: "new content",
    });
    expect(useAppStore.getState().tabs[0].savedContent).toBe("new content");
  });

  it("uses the Rust save picker and then writes the selected path", async () => {
    invoke.mockResolvedValueOnce("C:/docs/renamed.txt");
    writeTextFile.mockImplementation(async (path: string, contents: string) => {
      await invoke("fs_write_file", { path, contents });
    });

    await useAppStore.getState().saveFileAs("tab-1");

    expect(invoke).toHaveBeenNthCalledWith(1, "fs_pick_save_file", {
      defaultName: "note.txt",
      filters: expect.any(Array),
    });
    expect(invoke).toHaveBeenNthCalledWith(2, "fs_write_file", {
      path: "C:/docs/renamed.txt",
      contents: "new content",
    });
  });

  it("keeps a rejected save dirty and offers Save As", async () => {
    const message = "This file was not opened with Open file in this app (C:/docs/note.txt). Use Open file to choose it again.";
    writeTextFile.mockRejectedValueOnce(new Error(message));

    await useAppStore.getState().saveFile("tab-1");

    expect(useAppStore.getState().tabs[0].savedContent).toBe("old content");
    expect(useAppStore.getState().fileNotice).toEqual({ message, action: "save-as" });
  });
});
