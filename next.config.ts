import type { NextConfig } from "next";
import { execFileSync } from "node:child_process";

function isAgentationBranch() {
  try {
    const branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return branch !== "" && branch !== "HEAD" && branch !== "main";
  } catch {
    return false;
  }
}

const isVercelProduction = process.env.VERCEL_ENV === "production";

const agentationEnabled = isVercelProduction
  ? false
  : process.env.AGENTATION_ENABLED === undefined
    ? isAgentationBranch()
    : process.env.AGENTATION_ENABLED === "true";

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
