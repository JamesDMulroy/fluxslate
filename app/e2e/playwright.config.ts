import { defineConfig, devices } from "@playwright/test";

// Headless, non-disruptive E2E config for FluxSlate's Phase 2 local workspace.
// Reuses the running Vite dev server on :1423 (never steals window focus — headless Chromium).
export default defineConfig({
  testDir: ".",
  // Two opt-in harnesses have their own configs and are excluded here:
  //  - perf-baseline: production-preview build + 300s budget, would false-gate
  //    the 30s functional suite (e2e/perf.playwright.config.ts).
  //  - screenshots: overwrites the committed prelaunch evidence bundle in place,
  //    so it must never run as a side effect of a functional run
  //    (e2e/screenshots.playwright.config.ts).
  testIgnore: /(perf-baseline|screenshots)\.spec\.ts/,
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  workers: 1,
  reporter: [["list"], ["json", { outputFile: ".artifacts/results.json" }]],
  outputDir: ".artifacts/test-results",
  timeout: 30_000,
  use: {
    baseURL: "http://localhost:1423",
    headless: true,
    screenshot: "on",
    trace: "retain-on-failure",
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:1423",
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
