import { beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "../lib/safeTauri";
import { readTextFile } from "../lib/fs-bridge";
import { useAppStore } from "./appStore";

vi.mock("../lib/safeTauri", () => ({
  invoke: vi.fn(),
  isTauri: () => true,
}));

vi.mock("../lib/fs-bridge", () => ({
  readTextFile: vi.fn(),
}));

describe("open file security flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAppStore.setState({
      tabs: [],
      activeTabId: null,
      recentFiles: [],
      fileNotice: null,
      isMacroRecording: false,
      macroPlaybackRunning: false,
    });
  });

  it("does not open an unapproved stored path and exposes the open-file notice", async () => {
    const message = "This file was not opened with Open file in this app (stored path). Use Open file to choose it again.";
    vi.mocked(readTextFile).mockRejectedValueOnce(new Error(message));

    await useAppStore.getState().openFilePath("C:/stored.txt");

    expect(useAppStore.getState().tabs).toHaveLength(0);
    expect(useAppStore.getState().fileNotice).toEqual({ message, action: "open-file" });
  });

  it("opens an approved path", async () => {
    vi.mocked(readTextFile).mockResolvedValueOnce("hello");

    await useAppStore.getState().openFilePath("C:/approved.txt");

    expect(useAppStore.getState().tabs).toHaveLength(1);
    expect(useAppStore.getState().tabs[0].filePath).toBe("C:/approved.txt");
  });

  it("uses the Rust open-file picker", async () => {
    vi.mocked(invoke).mockResolvedValueOnce("C:/picked.txt");
    vi.mocked(readTextFile).mockResolvedValueOnce("picked");

    await useAppStore.getState().openFile();

    expect(invoke).toHaveBeenCalledWith("fs_pick_open_file", expect.objectContaining({ filters: expect.anything() }));
  });
});
