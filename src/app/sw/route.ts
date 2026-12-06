import { serviceWorker } from "@/features/music/utils/service-worker";
import { withUser } from "@/lib/auth/middleware";

// The worker for Offline (docs/adr/0012), at the root so it controls every page. Behind sign-in
// like the pages that register it: the browser sends the cookie when it fetches or updates it
const SOURCE = `(${serviceWorker.toString()})(self);\n`;

export const GET = withUser(() =>
  Promise.resolve(
    new Response(SOURCE, {
      headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-cache" },
    }),
  ),
);
