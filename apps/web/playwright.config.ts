import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  use: { baseURL: process.env.SMOKE_URL ?? "http://localhost:3000", trace: "retain-on-failure",
    video: process.env.RECORD_DEMO === "1" ? { mode: "on", size: { width: 1280, height: 900 } } : "off" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], channel: process.env.SMOKE_BROWSER_CHANNEL,
    viewport: { width: 1280, height: 900 } } }],
});
