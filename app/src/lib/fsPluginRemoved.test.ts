import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// FluxSlate 0.3.0: Rust never used tauri-plugin-fs (files go through fs_commands.rs and the dialog
// plugin's pickers) and the renderer has no fs permission, so the plugin is neither a dependency nor
// registered. The capability stays core-only.
const read = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

describe("fs plugin removed", () => {
  it("the Rust app neither depends on nor registers tauri-plugin-fs", () => {
    expect(read("src-tauri/Cargo.toml")).not.toMatch(/^tauri-plugin-fs\s*=/m);
    expect(read("src-tauri/src/lib.rs")).not.toContain("tauri_plugin_fs");
  });

  it("the capability grants no fs, dialog or shell permission", () => {
    const cap = JSON.parse(read("src-tauri/capabilities/default.json"));
    const ids = cap.permissions.map((p: unknown) => (typeof p === "string" ? p : (p as { identifier?: string }).identifier ?? ""));
    expect(ids.filter((id: string) => /^(fs|dialog|shell):/.test(id))).toEqual([]);
  });
});
