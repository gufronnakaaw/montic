import type { NextConfig } from "next";

import pkg from "./package.json";

const nextConfig: NextConfig = {
  env: {
    MONTIC_VERSION: pkg.version,
  },
  allowedDevOrigins: ["192.168.1.15", "192.168.*.*"],
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    return [
      { source: "/nodes", destination: "/servers", permanent: true },
      { source: "/settings", destination: "/settings/data-sources", permanent: false },
    ];
  },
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
