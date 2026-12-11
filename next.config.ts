import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  output: "standalone",
  agentRules: false,
  // tsc checks the types once, in CI's static job, before any deploy (and in the pre-commit hook);
  // checking again inside `next build` ran the 4 GB server out of memory and killed deploys
  typescript: { ignoreBuildErrors: true },
  // Going back to a page seen in the last five minutes shows it as it was, without asking the server
  // and rebuilding its pictures; a change shown by a server page, and signing out, refresh it
  // (router.refresh, docs/conventions.md)
  experimental: { staleTimes: { dynamic: 300 } },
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
