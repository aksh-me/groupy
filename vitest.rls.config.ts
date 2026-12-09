import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

// Database-rule tests run against the groupy-dev Supabase project, using the keys in .env.test.
export default defineConfig({
  test: {
    include: ["tests/rls/**/*.test.ts"],
    env: loadEnv("test", process.cwd(), ""),
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
