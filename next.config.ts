import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Pictures go browser → Blob directly (components/blob-field.tsx); forms
    // only carry text and URLs, so this is just headroom.
    serverActions: { bodySizeLimit: "5mb" },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
      { protocol: "https", hostname: "img.clerk.com" },
    ],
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
