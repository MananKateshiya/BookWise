import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "covers.openlibrary.org" },
      {protocol: "https", hostname: "l0viacvj7zqhewub.private.blob.vercel-storage.com"}
    ],
  },
  experimental:{
    serverActions:{
      bodySizeLimit: '100mb',
    }
  }
};

export default nextConfig;
