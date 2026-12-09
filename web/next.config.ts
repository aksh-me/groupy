import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The shared rules package is TypeScript source; let Next compile it.
  transpilePackages: ["@groupy/shared"],
  // Every page depends on who is signed in, so pre-rendering (cacheComponents) gains nothing here.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
