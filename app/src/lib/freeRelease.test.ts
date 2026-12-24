import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");
const absentFiles = [
  "src-tauri/src/entitlements.rs",
  "src-tauri/src/license.rs",
  "src/lib/entitlements.ts",
  "src/lib/useEntitlements.tsx",
  "src/lib/Gate.tsx",
  "src/components/LicenseGate.tsx",
  "../site/js/bastion.js",
];

function sourceFiles(directory: string): string[] {
  return readdirSync(join(root, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.isFile() && /\.tsx?$/.test(entry.name) && !entry.name.endsWith(".test.ts") ? [path] : [];
  });
}

describe("free release", () => {
  it("removes licensing implementation files", () => {
    for (const path of absentFiles) expect(existsSync(join(root, path)), path).toBe(false);
  });

  it("removes licensing and Pro copy from application source", () => {
    const banned = ["Account & license", "Account and license", "14-day", "Pro trial", "license token", "Buying a license", "ProLockCard", "ProBadge", "useEntitlements"];
    for (const path of sourceFiles("src")) {
      const contents = read(path);
      for (const phrase of banned) expect(contents, `${path} contains ${phrase}`).not.toContain(phrase);
    }
  });

  it("removes licensing and updater hooks from the Rust library", () => {
    const contents = read("src-tauri/src/lib.rs");
    for (const phrase of ["mod entitlements", "mod license", "entitlements::", "license::", "tauri_plugin_updater", "check_for_updates", "install_update"]) {
      expect(contents).not.toContain(phrase);
    }
  });

  it("removes licensing routes and entitlement checks from the API", () => {
    const contents = read("src-tauri/src/api.rs");
    for (const phrase of ["/v1/license", "/v1/pro/", "require_entitlement"]) expect(contents).not.toContain(phrase);
  });

  it("removes licensing and updater dependencies", () => {
    const contents = read("src-tauri/Cargo.toml");
    for (const dependency of ["keyring", "tauri-plugin-updater", "ed25519-dalek"]) {
      const escaped = dependency.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      expect(new RegExp(`^${escaped}\\s*=`, "m").test(contents), dependency).toBe(false);
    }
  });

  it("removes updater configuration and capability permissions", () => {
    const config = JSON.parse(read("src-tauri/tauri.conf.json"));
    expect(config.plugins?.updater).toBeUndefined();
    const capabilities = JSON.parse(read("src-tauri/capabilities/default.json"));
    const permissions: string[] = capabilities.permissions ?? [];
    expect(permissions.some((permission) => permission.startsWith("updater:"))).toBe(false);
  });
});

// A test file vitest never collects cannot fail, so it proves nothing. While vitest.config.ts only
// includes *.test.ts, no *.test.tsx may exist under src (rewrite such a test as a .test.ts against the
// module and its invoke calls; rendering is covered by the e2e specs).
describe("every unit test file can run", () => {
  it("has no *.test.tsx while vitest only collects *.test.ts", () => {
    const config = readFileSync(join(process.cwd(), "vitest.config.ts"), "utf8");
    if (/\.test\.tsx|\.test\.\{?ts,tsx|test\.\[jt\]sx|\.tsx\?/.test(config)) return;
    const found: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(join(process.cwd(), dir), { withFileTypes: true })) {
        const path = `${dir}/${entry.name}`;
        if (entry.isDirectory()) { if (entry.name !== "node_modules") walk(path); }
        else if (entry.name.endsWith(".test.tsx")) found.push(path);
      }
    };
    walk("src");
    expect(found, "these tests never run; rewrite them as .test.ts").toEqual([]);
  });
});
