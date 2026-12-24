import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: Array<{ cmd: string; args: unknown }> = [];
vi.mock("./safeTauri", () => ({
  isTauri: () => true,
  invoke: vi.fn(async (cmd: string, args: unknown) => { calls.push({ cmd, args }); return cmd === "app_state_get" ? null : undefined; }),
}));

import { load } from "./appState";

describe("app state goes through fixed Rust stores, never a renderer path", () => {
  beforeEach(() => { calls.length = 0; });

  it("maps the old store file name to a store id and never sends a path", async () => {
    const s = await load("fluxslate-state.json");
    expect(await s.get("settings")).toBeUndefined();
    await s.set("settings", { zoom: 1 });
    expect(calls).toEqual([
      { cmd: "app_state_get", args: { store: "state", key: "settings" } },
      { cmd: "app_state_set", args: { store: "state", key: "settings", value: { zoom: 1 } } },
    ]);
  });

  it("refuses any other name (no path can reach Rust)", async () => {
    await expect(load("../../evil.json")).rejects.toThrow(/Unknown app state store/);
    await expect(load("C:/ProgramData/Microsoft/Windows/Start Menu/Programs/Startup/a.cmd")).rejects.toThrow();
  });

  it("no store plugin import and no store: permission remain", () => {
    const walk = (d: string): string[] => readdirSync(d).flatMap((n) => {
      const f = join(d, n);
      if (statSync(f).isDirectory()) return n === "__tests__" ? [] : walk(f);
      return /\.(ts|tsx)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [f] : [];
    });
    expect(walk(join(process.cwd(), "src")).filter((f) => readFileSync(f, "utf8").includes("@tauri-apps/plugin-store"))).toEqual([]);
    const cap = JSON.parse(readFileSync(join(process.cwd(), "src-tauri/capabilities/default.json"), "utf8"));
    expect(cap.permissions.filter((p: unknown) => typeof p === "string" && p.startsWith("store:"))).toEqual([]);
    expect(readFileSync(join(process.cwd(), "src-tauri/Cargo.toml"), "utf8")).not.toMatch(/tauri-plugin-store/);
  });
});
