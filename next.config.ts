import type { NextConfig } from "next";

/**
 * Agentation (toolbar anotasi UI) hanya untuk pengembangan lokal.
 *
 * Nilai `APP_ENV`:
 *   - "development" -> toolbar tampil (default saat lokal / `next dev`).
 *   - "production"  -> toolbar disembunyikan.
 *
 * Precedence:
 *   1. Vercel Production (`VERCEL_ENV=production`) SELALU memaksa nonaktif.
 *   2. `AGENTATION_ENABLED=true|false` (bila diisi) menjadi override manual.
 *   3. Selain itu ikuti `APP_ENV`. Default: "production" di semua deployment
 *      Vercel, "development" di lokal.
 */
const isVercelProduction = process.env.VERCEL_ENV === "production";

const appEnv =
  process.env.APP_ENV ?? (process.env.VERCEL ? "production" : "development");

const agentationEnabled = isVercelProduction
  ? false
  : process.env.AGENTATION_ENABLED !== undefined
    ? process.env.AGENTATION_ENABLED === "true"
    : appEnv === "development";

const nextConfig: NextConfig = {
  env: {
    AGENTATION_ENABLED: agentationEnabled ? "true" : "false",
  },
  reactCompiler: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "utfs.io" },
      { protocol: "https", hostname: "*.ufs.sh" },
      { protocol: "https", hostname: "uploadthing.com" },
      { protocol: "http", hostname: "localhost" },
      { protocol: "http", hostname: "127.0.0.1" },
    ],
  },
  turbopack: {
    resolveAlias: {
      "@prisma/client": "@prisma/client",
    },
  },
};

export default nextConfig;
