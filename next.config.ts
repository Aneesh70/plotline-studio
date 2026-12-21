import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages here are per-user and session-driven, so Cache Components is left off.
  // authInterrupts enables forbidden(), which gives a real 403 for non-admins.
  experimental: {
    authInterrupts: true,
    // The portfolio form can carry three pictures of up to 2 MB each.
    serverActions: { bodySizeLimit: "7mb" },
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
