import type { NextConfig } from "next";

// Production: a static export in out/, served by FastAPI (one service, relative URLs).
// Development: `npm run dev` on :3000 proxies the API to FastAPI on :8000.
const isDev = process.env.NODE_ENV === "development";
const API = process.env.GASHA_API ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  poweredByHeader: false,
  images: { unoptimized: true },
  ...(isDev
    ? {
        async rewrites() {
          return ["/api/:p*", "/partner/:p*", "/demo-partner/:p*", "/demo-bank/:p*", "/ussd", "/static/:p*"].map(
            (source) => ({ source, destination: API + source }),
          );
        },
      }
    : { output: "export" as const }),
};

export default nextConfig;
