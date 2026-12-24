import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { faviconSrc } from "./advancedBlocks";

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return name === "__tests__" ? [] : sources(full);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
  });
}

describe("bookmark favicons", () => {
  it("render only inlined images", () => {
    expect(faviconSrc("https://www.google.com/s2/favicons?domain=example.com")).toBeNull();
    expect(faviconSrc("http://example.com/favicon.ico")).toBeNull();
    expect(faviconSrc("//example.com/favicon.ico")).toBeNull();
    expect(faviconSrc("javascript:alert(1)")).toBeNull();
    expect(faviconSrc(undefined)).toBeNull();
    expect(faviconSrc("data:image/png;base64,AAA")).toBe("data:image/png;base64,AAA");
  });

  it("no app source uses the Google favicon service", () => {
    const hits = sources(join(process.cwd(), "src")).filter((f) => readFileSync(f, "utf8").includes("google.com/s2"));
    expect(hits).toEqual([]);
  });
});
