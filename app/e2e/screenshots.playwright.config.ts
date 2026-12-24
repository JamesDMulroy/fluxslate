import { defineConfig, devices } from "@playwright/test";

// Dedicated config for the prelaunch screenshot capture
// (docs/screenshots/prelaunch/). Kept out of the functional suite
// because the spec OVERWRITES the committed evidence bundle in place — an
// ordinary `npm run test:e2e` must never do that. Same isolation rationale as
// e2e/perf.playwright.config.ts.
//
// Uses the dev server (same surface as the functional suite) so the captures
// match the UI the a11y/functional specs assert against.
export default defineConfig({
  testDir: ".",
  testMatch: /screenshots\.spec\.ts/,
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  workers: 1,
  reporter: [["list"]],
  outputDir: ".artifacts/screenshots-test-results",
  timeout: 60_000,
  use: {
    baseURL: "http://localhost:1423",
    headless: true,
    // The spec writes its own curated PNGs; per-test artifacts would only add noise.
    screenshot: "off",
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
