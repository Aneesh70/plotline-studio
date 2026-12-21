import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages here are per-user and session-driven, so Cache Components is left off.
  // authInterrupts enables forbidden(), which gives a real 403 for non-admins.
  experimental: {
    authInterrupts: true,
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
