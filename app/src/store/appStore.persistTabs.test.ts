import { beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "../lib/safeTauri";
import { readTextFile } from "../lib/fs-bridge";
import { persistTabs, persistClosedTabs } from "../lib/persistence";
import { useAppStore } from "./appStore";
import type { Tab } from "../types";

vi.mock("../lib/safeTauri", () => ({
  invoke: vi.fn(),
  isTauri: () => true,
}));

vi.mock("../lib/fs-bridge", () => ({
  readTextFile: vi.fn(),
}));

let kept: Record<string, unknown> = {};
let setError: Error | null = null;

function tab(id: string, over: Partial<Tab> = {}): Tab {
  return {
    id,
    title: id,
    filePath: null,
    content: "",
    savedContent: "",
    language: "plaintext",
    viewMode: "edit",
    cursorLine: 1,
    cursorCol: 1,
    ...over,
  } as Tab;
}

beforeEach(() => {
  vi.clearAllMocks();
  kept = {};
  setError = null;
  vi.mocked(invoke).mockImplementation((async (cmd: string, args: { key: string; value?: unknown }) => {
    if (cmd === "app_state_set") {
      if (setError) throw setError;
      kept[args.key] = args.value;
      return null;
    }
    if (cmd === "app_state_get") return kept[args.key] ?? null;
    return null;
  }) as never);
  useAppStore.setState({ tabs: [], activeTabId: null, closedTabs: [], fileNotice: null });
});

describe("tab persistence without saved text", () => {
  it("stores a clean file tab without text and restores it from disk", async () => {
    await persistTabs([tab("a", { filePath: "C:/a.txt", content: "hello", savedContent: "hello" })], "a");
    const stored = (kept.tabs as Array<Record<string, unknown>>)[0];
    expect(stored.content).toBe("");
    expect(stored.savedContent).toBe("");
    expect(stored.contentOnDisk).toBe(true);
    expect(JSON.stringify(kept.tabs)).not.toContain("hello");

    vi.mocked(readTextFile).mockResolvedValueOnce("hello from disk");
    await useAppStore.getState().init();
    const tabs = useAppStore.getState().tabs;
    expect(tabs).toHaveLength(1);
    expect(tabs[0].id).toBe("a");
    expect(tabs[0].title).toBe("a");
    expect(tabs[0].content).toBe("hello from disk");
    expect(tabs[0].savedContent).toBe("hello from disk");
    expect(useAppStore.getState().activeTabId).toBe("a");
    expect(useAppStore.getState().fileNotice).toBeNull();
  });

  it("keeps the edits of a dirty file tab and re-reads savedContent", async () => {
    await persistTabs([tab("d", { filePath: "C:/d.txt", content: "edited", savedContent: "old text" })], "d");
    const stored = (kept.tabs as Array<Record<string, unknown>>)[0];
    expect(stored.content).toBe("edited");
    expect(stored.savedContent).toBe("");

    vi.mocked(readTextFile).mockResolvedValueOnce("disk text");
    await useAppStore.getState().init();
    const t = useAppStore.getState().tabs[0];
    expect(t.content).toBe("edited");
    expect(t.savedContent).toBe("disk text");
  });

  it("keeps untitled tabs whole", async () => {
    await persistTabs([tab("u", { content: "draft", savedContent: "" })], "u");
    const stored = (kept.tabs as Array<Record<string, unknown>>)[0];
    expect(stored.content).toBe("draft");
    await useAppStore.getState().init();
    expect(useAppStore.getState().tabs[0].content).toBe("draft");
    expect(readTextFile).not.toHaveBeenCalled();
  });

  it("clean tab whose file is gone: empty tab with path and an open-file notice", async () => {
    await persistTabs([tab("g", { filePath: "C:/gone.txt", content: "x", savedContent: "x" })], "g");
    vi.mocked(readTextFile).mockRejectedValueOnce(new Error("File not found"));
    await useAppStore.getState().init();
    const t = useAppStore.getState().tabs[0];
    expect(t.filePath).toBe("C:/gone.txt");
    expect(t.content).toBe("");
    expect(useAppStore.getState().fileNotice).toEqual({ message: "File not found", action: "open-file" });
  });

  it("dirty tab whose file is gone stays dirty with its content", async () => {
    await persistTabs([tab("g", { filePath: "C:/gone.txt", content: "mine", savedContent: "old" })], "g");
    vi.mocked(readTextFile).mockRejectedValueOnce(new Error("File not found"));
    await useAppStore.getState().init();
    const t = useAppStore.getState().tabs[0];
    expect(t.content).toBe("mine");
    expect(t.content).not.toBe(t.savedContent);
    expect(useAppStore.getState().fileNotice?.action).toBe("open-file");
  });

  it("loads 0.2.1 state (content for every tab, no contentOnDisk) unchanged", async () => {
    kept.tabs = [
      tab("o1", { filePath: "C:/old.txt", content: "old content", savedContent: "old content" }),
      tab("o2", { filePath: "C:/old2.txt", content: "changed", savedContent: "before" }),
      tab("o3", { content: "untitled" }),
    ];
    kept.activeTabId = "o2";
    await useAppStore.getState().init();
    const tabs = useAppStore.getState().tabs;
    expect(tabs.map((t) => [t.id, t.content, t.savedContent])).toEqual([
      ["o1", "old content", "old content"],
      ["o2", "changed", "before"],
      ["o3", "untitled", ""],
    ]);
    expect(readTextFile).not.toHaveBeenCalled();
    expect(useAppStore.getState().fileNotice).toBeNull();
  });

  it("closedTabs follow the same rule", async () => {
    await persistClosedTabs([
      tab("c1", { filePath: "C:/c1.txt", content: "clean text", savedContent: "clean text" }),
      tab("c2", { filePath: "C:/c2.txt", content: "dirty", savedContent: "was" }),
      tab("c3", { content: "untitled" }),
    ]);
    const stored = kept.closedTabs as Array<Record<string, unknown>>;
    expect(stored[0].content).toBe("");
    expect(stored[0].savedContent).toBe("");
    expect(stored[1].content).toBe("dirty");
    expect(stored[1].savedContent).toBe("");
    expect(stored[2].content).toBe("untitled");

    vi.mocked(readTextFile).mockResolvedValueOnce("c1 disk").mockResolvedValueOnce("c2 disk");
    await useAppStore.getState().init();
    const closed = useAppStore.getState().closedTabs;
    expect(closed.map((t) => [t.content, t.savedContent])).toEqual([
      ["c1 disk", "c1 disk"],
      ["dirty", "c2 disk"],
      ["untitled", ""],
    ]);
  });

  it("shows the too-much-text notice once when the store refuses a write", async () => {
    setError = new Error("value exceeds the 8 MiB limit");
    await persistTabs([tab("big", { content: "x" })], "big");
    const notice = {
      message: "Too much unsaved text to remember across restarts; save your documents.",
      action: "info",
    };
    expect(useAppStore.getState().fileNotice).toEqual(notice);

    useAppStore.setState({ fileNotice: null });
    await persistTabs([tab("big", { content: "xy" })], "big");
    expect(useAppStore.getState().fileNotice).toBeNull();
  });
});
