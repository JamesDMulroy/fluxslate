import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Pins the WebView security configuration (C1). The CSP only applies inside the Tauri app, so the
// e2e specs (which run against the Vite dev server in a plain browser) cannot see it; this test is
// what keeps it from widening again.
const conf = JSON.parse(readFileSync(join(process.cwd(), "src-tauri/tauri.conf.json"), "utf8"));
const cap = JSON.parse(readFileSync(join(process.cwd(), "src-tauri/capabilities/default.json"), "utf8"));

function directives(): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const part of String(conf.app.security.csp).split(";")) {
    const [name, ...values] = part.trim().split(/\s+/);
    if (name) out.set(name, values);
  }
  return out;
}

describe("WebView CSP", () => {
  it("allows no inline script and no eval", () => {
    const script = directives().get("script-src") ?? [];
    expect(script).toEqual(["'self'"]);
  });

  it("connects only to the app itself, Tauri IPC and the opt-in local collaboration server", () => {
    const connect = directives().get("connect-src") ?? [];
    expect([...connect].sort()).toEqual(
      ["'self'", "ipc:", "http://ipc.localhost", "ws://localhost:18436", "ws://127.0.0.1:18436", "http://localhost:18436", "http://127.0.0.1:18436"].sort(),
    );
    for (const v of connect) {
      expect(v, `${v} must not be a wildcard source`).not.toMatch(/^(https?:|wss?:)$|\*/);
    }
  });

  it("forbids plugins, base-tag hijacking and framing the app", () => {
    const d = directives();
    expect(d.get("object-src")).toEqual(["'none'"]);
    expect(d.get("base-uri")).toEqual(["'self'"]);
    expect(d.get("frame-ancestors")).toEqual(["'none'"]);
  });
});

describe("fs plugin scope", () => {
  it("is empty: the renderer gets no static fs scope (files come from the Rust dialogs)", () => {
    const scope = cap.permissions.find((p: unknown) => typeof p === "object" && p !== null && (p as { identifier?: string }).identifier === "fs:scope");
    expect(scope).toBeUndefined();
  });
});

describe("workspace roots", () => {
  it("cannot be registered from the renderer: only the Rust folder picker adds one", () => {
    const lib = readFileSync(join(process.cwd(), "src-tauri/src/lib.rs"), "utf8");
    expect(lib).not.toContain("fs_commands::fs_register_root");
    expect(lib).toContain("fs_commands::fs_pick_workspace");
    const fsRs = readFileSync(join(process.cwd(), "src-tauri/src/fs_commands.rs"), "utf8");
    expect(fsRs).not.toMatch(/#\[tauri::command\]\s*pub fn fs_register_root/);
  });
});

describe("approved workspace list", () => {
  it("lives outside every renderer-writable location", () => {
    const fsRs = readFileSync(join(process.cwd(), "src-tauri/src/fs_commands.rs"), "utf8");
    const fn = fsRs.slice(fsRs.indexOf("fn approved_roots_path"), fsRs.indexOf("fn load_roots_file"));
    expect(fn).toContain("app_local_data_dir()");
    expect(fn).not.toMatch(/app_config_dir|app_data_dir\(\)/);
    const files = fsRs.slice(fsRs.indexOf("fn approved_files_path"), fsRs.indexOf("fn load_files_file"));
    expect(files).toContain("app_local_data_dir()");
  });

  it("the renderer has no fs or dialog plugin permission at all", () => {
    const ids = cap.permissions.map((p: unknown) => (typeof p === "string" ? p : (p as { identifier?: string }).identifier ?? ""));
    expect(ids.filter((id: string) => id.startsWith("fs:") || id.startsWith("dialog:"))).toEqual([]);
  });
});
