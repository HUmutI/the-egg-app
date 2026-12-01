import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      // The agent's frame on the-egg.club: only the site (and the app) may frame it.
      {
        source: "/ask/embed",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'self' https://the-egg.club https://www.the-egg.club",
          },
        ],
      },
    ];
  },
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
