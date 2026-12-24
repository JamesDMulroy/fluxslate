import { beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "../lib/safeTauri";
import { useAppStore } from "./appStore";

vi.mock("../lib/safeTauri", () => ({
  invoke: vi.fn(),
  isTauri: () => true,
}));

vi.mock("../lib/fs-bridge", () => ({
  readTextFile: vi.fn(),
}));

let kept: Record<string, unknown> = {};

function stored(id: string, over: Record<string, unknown>): Record<string, unknown> {
  return {
    id,
    title: id,
    filePath: null,
    content: "text " + id,
    savedContent: "",
    language: "plaintext",
    cursorLine: 1,
    cursorCol: 1,
    ...over,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  kept = {};
  vi.mocked(invoke).mockImplementation((async (cmd: string, args: { key: string; value?: unknown }) => {
    if (cmd === "app_state_set") {
      kept[args.key] = args.value;
      return null;
    }
    if (cmd === "app_state_get") return kept[args.key] ?? null;
    return null;
  }) as never);
  useAppStore.setState({ tabs: [], activeTabId: null, closedTabs: [] });
});

describe("split preview removed (FLD2)", () => {
  it("loads a stored 0.2.1 tab with viewMode split as a normal tab without viewMode", async () => {
    kept.tabs = [stored("s1", { viewMode: "split" })];
    kept.activeTabId = "s1";
    await useAppStore.getState().init();
    const t = useAppStore.getState().tabs[0] as unknown as Record<string, unknown>;
    expect(t.id).toBe("s1");
    expect(t.content).toBe("text s1");
    expect("viewMode" in t).toBe(false);
  });

  it("loads a legacy splitMode true tab without viewMode or splitMode", async () => {
    kept.tabs = [stored("s2", { splitMode: true })];
    kept.activeTabId = "s2";
    await useAppStore.getState().init();
    const t = useAppStore.getState().tabs[0] as unknown as Record<string, unknown>;
    expect(t.id).toBe("s2");
    expect("viewMode" in t).toBe(false);
    expect("splitMode" in t).toBe(false);
  });

  it("ignores a recorded old setViewMode macro step", async () => {
    useAppStore.setState({
      macros: [
        {
          id: "m1",
          name: "old",
          createdAt: 0,
          steps: [{ id: "st1", action: "setViewMode", payload: { mode: "split" } }],
        },
      ],
    } as never);
    await expect(useAppStore.getState().playMacro("m1")).resolves.toBeUndefined();
    expect(useAppStore.getState().macroPlaybackRunning).toBe(false);
    expect((useAppStore.getState() as unknown as Record<string, unknown>).setViewMode).toBeUndefined();
  });
});
