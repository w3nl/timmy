// @ts-check
// The automatic tests: Playwright plays the game in Chromium (npm test). See tests/ and AGENTS.md.
const { defineConfig, devices } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:4191",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // PW_CHROMIUM: use a Chromium that is already installed instead of Playwright's own (handy without internet)
    ...(process.env.PW_CHROMIUM ? { launchOptions: { executablePath: process.env.PW_CHROMIUM } } : {})
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 960, height: 540 } }, testIgnore: /phone\.spec/ },
    { name: "phone", use: { ...devices["Pixel 7"] }, testMatch: /phone\.spec/ }
  ],
  webServer: {
    command: "node tools/serve.js 4191",
    url: "http://127.0.0.1:4191",
    reuseExistingServer: !process.env.CI
  }
});
