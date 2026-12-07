import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  output: "standalone",
  agentRules: false,
  // Everything is behind sign-in; src/proxy.ts sends visitors on to the sign-in page.
  // The Feed is the first page; /dashboard (the former Start page) only holds the Profile now
  redirects: () =>
    Promise.resolve([
      ...["/", "/dashboard"].map((source) => ({ source, destination: "/music", permanent: false })),
      // Watch Later became Saved Videos (glossary)
      {
        source: "/music/library/watch-later",
        destination: "/music/library/songs",
        permanent: true,
      },
    ]),
};

export default createNextIntlPlugin("./src/lib/i18n/request.ts")(nextConfig);
