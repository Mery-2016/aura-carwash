import type { NextConfig } from "next";

const config: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  poweredByHeader: false,
  devIndicators: false,
  agentRules: false,
  turbopack: { root: import.meta.dirname },
};
export default config;
