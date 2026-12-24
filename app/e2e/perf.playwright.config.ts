import { defineConfig, devices } from "@playwright/test";

// Dedicated config for the perf-baseline harness.
// Builds production (vite build) and serves it via vite preview — closer to a real
// shipped bundle than the dev-server config used by the main e2e suite. Still a browser
// (no Tauri runtime), so these numbers label as browser-safe, never installed-app cold start.
export default defineConfig({
  testDir: ".",
  testMatch: /perf-baseline\.spec\.ts/,
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  workers: 1,
  reporter: [["list"]],
  outputDir: ".artifacts/perf-test-results",
  timeout: 300_000,
  use: {
    baseURL: "http://localhost:4174",
    headless: true,
    screenshot: "off",
    trace: "off",
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: "npm run build && npm run preview -- --port 4174 --strictPort",
    url: "http://localhost:4174",
    reuseExistingServer: false,
    timeout: 180_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
