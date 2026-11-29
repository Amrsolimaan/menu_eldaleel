import type { NextConfig } from "next";

// Dev-only pages use the `.dev.tsx` extension (plan §9.6): they exist in
// `next dev`, and in a build only when MENU_DEV_PAGES=1 (used once in W1 to
// prove the mechanism). The production export never contains them.
const devPages = process.env.NODE_ENV !== "production" || process.env.MENU_DEV_PAGES === "1";

const nextConfig: NextConfig = {
  output: "export",
  images: {
    unoptimized: true,
  },
  pageExtensions: devPages ? ["dev.tsx", "tsx", "ts"] : ["tsx", "ts"],
  experimental: {
    agentFeedback: true,
  },
};

export default nextConfig;
