import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
