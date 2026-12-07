import type { MetadataRoute } from "next";

import { ROUTES } from "@/const/routes";

// Installable on a phone's home screen; Offline, the service worker serves the offline page (ADR 0012)
const manifest = (): MetadataRoute.Manifest => ({
  name: "Bom Time",
  short_name: "Bom Time",
  start_url: ROUTES.dashboard,
  display: "standalone",
  background_color: "#3c1765",
  theme_color: "#3c1765",
  icons: [192, 512].flatMap((size) =>
    (["any", "maskable"] as const).map((purpose) => ({
      src: `/icon-${String(size)}.png`,
      sizes: `${String(size)}x${String(size)}`,
      type: "image/png",
      purpose,
    })),
  ),
});

export default manifest;
