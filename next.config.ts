import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  output: "standalone",
  agentRules: false,
  // Everything is behind sign-in; src/proxy.ts sends visitors on to the sign-in page
  redirects: () => Promise.resolve([{ source: "/", destination: "/dashboard", permanent: false }]),
};

export default createNextIntlPlugin("./src/lib/i18n/request.ts")(nextConfig);
