import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "i.ibb.co", port: "", pathname: "/**", search: "" },
      {
        protocol: "https",
        hostname: "placehold.co",
        port: "",
        pathname: "/600x400/png",
      },
    ],
    maximumRedirects: 0,
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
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
