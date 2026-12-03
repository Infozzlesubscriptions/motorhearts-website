import type { NextConfig } from "next";
import path from "node:path";

const rawLoader = path.resolve("loaders/raw.cjs");
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.php": { loaders: [rawLoader], as: "*.js" },
      "*.md": { loaders: [rawLoader], as: "*.js" },
    },
  },
  webpack(config) {
    config.module.rules.push({ resourceQuery: /raw/, use: [rawLoader] });
    return config;
  },
};

export default nextConfig;
