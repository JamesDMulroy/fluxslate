import { beforeEach, describe, expect, it, vi } from "vitest";

const { listWorkspaceTree } = vi.hoisted(() => ({
  listWorkspaceTree: vi.fn(),
}));

vi.mock("../lib/fs-bridge", () => ({
  createDirectory: vi.fn(),
  deletePath: vi.fn(),
  listWorkspaceTree,
  movePath: vi.fn(),
  readTextFile: vi.fn().mockRejectedValue(new Error("missing")),
  readTextFileWithEncoding: vi.fn(),
  writeTextFile: vi.fn().mockResolvedValue(undefined),
}));

import { useWorkspaceStore } from "./workspaceSlice";

const rustMessage =
  "This folder was not opened through Open folder. Choose it with Open folder to allow access.";

describe("workspace reopen rejection", () => {
  beforeEach(() => {
    listWorkspaceTree.mockReset();
    useWorkspaceStore.setState({
      activeTabId: null,
      error: null,
      goals: {},
      loading: false,
      namedSessions: [],
      rootPath: null,
      tabs: [],
      tree: [],
    });
  });

  it("keeps the previous workspace closed and exposes the rejection message", async () => {
    listWorkspaceTree.mockRejectedValueOnce(new Error(rustMessage));

    await useWorkspaceStore.getState().openWorkspace("/restricted");

    const state = useWorkspaceStore.getState();
    expect(state.rootPath).toBeNull();
    expect(state.tree).toEqual([]);
    expect(state.error).toBe(rustMessage);
    expect(state.loading).toBe(false);
  });

  it("opens the workspace when listing succeeds", async () => {
    listWorkspaceTree.mockResolvedValueOnce([
      { children: [], isDirectory: false, name: "note.md", path: "/allowed/note.md" },
    ]);

    await useWorkspaceStore.getState().openWorkspace("/allowed");

    const state = useWorkspaceStore.getState();
    expect(state.rootPath).toBe("/allowed");
    expect(state.tree).toHaveLength(1);
    expect(state.error).toBeNull();
  });
});
