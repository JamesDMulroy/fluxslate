import type { Page } from "@playwright/test";

export interface FsSeed {
  root: string;
  files: Record<string, string>; // path -> contents
  byteFiles?: Record<string, number[]>; // path -> raw bytes (e.g. UTF-16 with BOM)
  dirs?: string[]; // extra empty directories
}

export const defaultSeed: FsSeed = {
  root: "/workspace",
  files: {
    "/workspace/Welcome.md": "# Welcome\n\nThis is a seeded note.\n",
    "/workspace/notes/ideas.md": "# Ideas\n\n- first\n",
  },
  dirs: ["/workspace/notes"],
};

/**
 * Installs a faithful in-memory backend behind Tauri v2's real IPC entry point
 * (`window.__TAURI_INTERNALS__.invoke`). The real app code (safeTauri -> @tauri-apps/api/core
 * -> __TAURI_INTERNALS__.invoke) runs unmodified; only the disk layer is simulated.
 * This drives the genuine App.tsx / workspaceSlice / Editor / FileTree / Tabs components.
 */
export async function installTauriFs(page: Page, seed: FsSeed = defaultSeed): Promise<void> {
  await page.addInitScript((s: FsSeed) => {
    const norm = (p: string) => p.replace(/\\/g, "/").replace(/\/+/g, "/");
    const files = new Map<string, string>();
    // Byte-backed entries mirror the fs_*_file_bytes commands (encoding saves).
    const byteFiles = new Map<string, number[]>();
    const dirs = new Set<string>();
    const ensureParents = (p: string) => {
      const parts = norm(p).split("/").filter(Boolean);
      let cur = "";
      for (let i = 0; i < parts.length - 1; i++) {
        cur += "/" + parts[i];
        dirs.add(cur);
      }
    };
    dirs.add(norm(s.root));
    for (const d of s.dirs ?? []) dirs.add(norm(d));
    for (const [p, c] of Object.entries(s.files)) {
      files.set(norm(p), c);
      ensureParents(norm(p));
    }
    for (const [p, b] of Object.entries(s.byteFiles ?? {})) {
      byteFiles.set(norm(p), b);
      ensureParents(norm(p));
    }

    interface Node { name: string; path: string; isDirectory: boolean; children?: Node[]; }
    const nameOf = (p: string) => norm(p).split("/").filter(Boolean).pop() ?? p;
    const parentOf = (p: string) => "/" + norm(p).split("/").filter(Boolean).slice(0, -1).join("/");

    const buildTree = (root: string): Node[] => {
      const r = norm(root);
      const childrenOf = (dir: string): Node[] => {
        const out: Node[] = [];
        for (const d of dirs) {
          if (d !== r && parentOf(d) === dir) {
            out.push({ name: nameOf(d), path: d, isDirectory: true, children: childrenOf(d) });
          }
        }
        for (const f of [...files.keys(), ...byteFiles.keys()]) {
          if (parentOf(f) === dir) out.push({ name: nameOf(f), path: f, isDirectory: false });
        }
        return out;
      };
      return childrenOf(r);
    };

    const handle = (cmd: string, args: Record<string, unknown> = {}): unknown => {
      if (cmd === "plugin:dialog|open") return s.root;
      // The workspace folder is now chosen by the Rust picker (fs_pick_workspace).
      if (cmd === "fs_pick_workspace") return s.root;
      // Single files come from the Rust open/save dialogs; the fixture behaves like a cancelled dialog.
      if (cmd === "fs_pick_open_file" || cmd === "fs_pick_save_file") return null;
      if (cmd === "fs_list_tree") return buildTree(String(args.rootPath));
      if (cmd === "fs_read_file") {
        const p = norm(String(args.path));
        if (files.has(p)) return files.get(p);
        if (byteFiles.has(p)) return new TextDecoder().decode(new Uint8Array(byteFiles.get(p)!));
        throw new Error(`No such file: ${p}`);
      }
      if (cmd === "fs_read_file_capped") {
        const p = norm(String(args.path));
        let content: string | undefined;
        if (files.has(p)) content = files.get(p);
        else if (byteFiles.has(p)) content = new TextDecoder().decode(new Uint8Array(byteFiles.get(p)!));
        else throw new Error(`No such file: ${p}`);
        const max = Number(args.maxBytes ?? Number.POSITIVE_INFINITY);
        // Mirror the Rust command: stat by byte length and skip (null) over the cap,
        // never returning the oversized content.
        const bytes = new TextEncoder().encode(content).length;
        return bytes > max ? null : content;
      }
      if (cmd === "fs_read_file_bytes") {
        const p = norm(String(args.path));
        if (byteFiles.has(p)) return byteFiles.get(p);
        if (files.has(p)) return Array.from(new TextEncoder().encode(files.get(p)!));
        throw new Error(`No such file: ${p}`);
      }
      if (cmd === "fs_write_file") {
        const p = norm(String(args.path));
        ensureParents(p);
        files.set(p, String(args.contents ?? ""));
        byteFiles.delete(p);
        return null;
      }
      if (cmd === "fs_write_file_bytes") {
        const p = norm(String(args.path));
        ensureParents(p);
        byteFiles.set(p, (args.contents as number[]) ?? []);
        files.delete(p);
        return null;
      }
      if (cmd === "fs_create_dir") {
        dirs.add(norm(String(args.path)));
        return null;
      }
      if (cmd === "fs_move_path") {
        const src = norm(String(args.sourcePath));
        const dest = norm(String(args.destinationPath));
        if (files.has(src)) { files.set(dest, files.get(src)!); files.delete(src); }
        if (byteFiles.has(src)) { byteFiles.set(dest, byteFiles.get(src)!); byteFiles.delete(src); }
        if (dirs.has(src)) { dirs.delete(src); dirs.add(dest); }
        ensureParents(dest);
        return null;
      }
      if (cmd === "fs_delete_path") {
        const p = norm(String(args.path));
        files.delete(p);
        byteFiles.delete(p);
        dirs.delete(p);
        for (const f of [...files.keys()]) if (f.startsWith(p + "/")) files.delete(f);
        for (const f of [...byteFiles.keys()]) if (f.startsWith(p + "/")) byteFiles.delete(f);
        for (const d of [...dirs]) if (d.startsWith(p + "/")) dirs.delete(d);
        return null;
      }
      // Minimal Tauri v2 event system so @tauri-apps/api/event listen() resolves cleanly.
      if (cmd === "plugin:event|listen") return nextListenerId++;
      if (cmd === "plugin:event|unlisten") return null;
      return null;
    };

    let nextCbId = 1;
    let nextListenerId = 1;
    const callbacks = new Map<number, (...a: unknown[]) => void>();

    (window as unknown as { __TAURI_INTERNALS__: unknown }).__TAURI_INTERNALS__ = {
      invoke: (cmd: string, args?: Record<string, unknown>) => {
        try { return Promise.resolve(handle(cmd, args ?? {})); }
        catch (e) { return Promise.reject(e); }
      },
      transformCallback: (cb: (...a: unknown[]) => void) => {
        const id = nextCbId++;
        callbacks.set(id, cb);
        return id;
      },
      unregisterListener: (_event?: string, id?: number) => {
        if (typeof id === "number") callbacks.delete(id);
      },
      // expose for assertions
      __dumpFs: () => ({ files: Object.fromEntries(files), byteFiles: Object.fromEntries(byteFiles), dirs: [...dirs] }),
    };

    // @tauri-apps/api/event reads unlisten from this separate global.
    (window as unknown as { __TAURI_EVENT_PLUGIN_INTERNALS__: unknown }).__TAURI_EVENT_PLUGIN_INTERNALS__ = {
      unregisterListener: (_event?: string, id?: number) => {
        if (typeof id === "number") callbacks.delete(id);
      },
    };
  }, seed);
}
