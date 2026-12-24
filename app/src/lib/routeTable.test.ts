import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The local REST API's route table must stay exactly main (3f775ae)'s table minus the licensing routes:
// /v1/license, /v1/license/trial and /v1/pro/ai-writing (a stub that answered 501).
// FluxSlate had no other Pro-gated REST route.
// Regenerate this list only on purpose, when a route is added or removed for a reason of its own.
const EXPECTED_ROUTES = [
  "/",
  "/api",
  "/api/action",
  "/api/content",
  "/api/entries/delete",
  "/api/entries/move",
  "/api/entries/rename",
  "/api/files",
  "/api/files/open",
  "/api/folders",
  "/api/health",
  "/api/notes",
  "/api/save",
  "/api/save-all",
  "/api/state",
  "/api/tabs/{id}/activate",
  "/api/tabs/{id}/caret",
  "/api/tabs/{id}/close",
  "/api/tabs/{id}/content",
  "/api/tabs/{id}/outline",
  "/api/tree",
  "/api/tree/refresh",
  "/api/ui/find-replace",
  "/api/ui/quick-open",
  "/api/ui/quick-open/query",
  "/api/workspace/open",
];

function registeredRoutes(): string[] {
  const source = readFileSync(join(process.cwd(), "src-tauri/src/api.rs"), "utf8");
  const code = source.split("#[cfg(test)]")[0];
  return [...code.matchAll(/\.route\(\s*"([^"]+)"/g)].map((m) => m[1]);
}

describe("REST route table", () => {
  it("registers exactly the expected routes, each once", () => {
    const routes = registeredRoutes();
    expect(new Set(routes).size, "a route is registered twice").toBe(routes.length);
    expect([...routes].sort()).toEqual([...EXPECTED_ROUTES].sort());
  });

  it("has no licensing or Pro route left", () => {
    for (const route of registeredRoutes()) expect(route).not.toMatch(/^\/v1\/(license|pro)/);
  });
});
