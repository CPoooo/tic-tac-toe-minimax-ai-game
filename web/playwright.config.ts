import { defineConfig, devices } from "@playwright/test"

const port = 4173

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  // Tests the built files, so run `npm run build && npm run build:arcade` first.
  webServer: { command: `npm run preview -- --port ${port} --strictPort`, port, reuseExistingServer: !process.env.CI },
  projects: [
    { name: "iphone", use: { ...devices["iPhone 13"] } },
    { name: "android", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1200, height: 800 } } },
  ],
})
