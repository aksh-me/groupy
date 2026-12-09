import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

// The sync server talks to the groupy-dev Supabase project, using the keys in the root .env.test.
export default defineConfig({
  test: {
    env: loadEnv("test", "..", ""),
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
