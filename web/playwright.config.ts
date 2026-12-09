import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Locally the keys come from ../.env.test; in CI they come from GitHub secrets.
if (existsSync("../.env.test")) process.loadEnvFile("../.env.test");

const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npx next dev --port ${PORT}`,
    url: `http://localhost:${PORT}/sign-in`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: process.env.SUPABASE_URL ?? "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY ?? "",
      NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN: "true",
    },
  },
});
