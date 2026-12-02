import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Server Actions default to a 1MB body limit; the invitation card
    // image upload (lib/event-card-image.ts) allows files up to 5MB, so
    // this needs raising to match, plus headroom for multipart overhead.
    serverActions: {
      bodySizeLimit: "6mb",
    },
  },
};

export default nextConfig;
