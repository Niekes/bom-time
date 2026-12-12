import "@/app/globals.css";

import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { cookies } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import type { ReactNode } from "react";

import { Providers } from "@/app/providers";
import { AppRoot } from "@/components/app-root";
import { SPLASH_DEVICES } from "@/const/splash";
import { PlayingProvider } from "@/features/music/components/playing";
import { UpdateBar } from "@/features/update/components/update-bar";
import { colorScheme, THEME_COOKIE } from "@/lib/theme";

// next/font downloads the fonts at build time and serves them from this app, never from Google
const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: "Bom Time",
  appleWebApp: {
    title: "Bom Time",
    // The page runs under the status bar, behind glass drawn by AppPage (docs/adr/0013)
    statusBarStyle: "black-translucent",
    startupImage: SPLASH_DEVICES.map(([width, height, ratio]) => ({
      url: `/splash/${String(width * ratio)}x${String(height * ratio)}.png`,
      media: `(device-width: ${String(width)}px) and (device-height: ${String(height)}px) and (-webkit-device-pixel-ratio: ${String(ratio)}) and (orientation: portrait)`,
    })),
  },
  // Next renders only mobile-web-app-capable; iOS shows the startup images only with this one
  other: { "apple-mobile-web-app-capable": "yes" },
};

// Renders <meta name="color-scheme"> from the user's Theme, so the canvas is themed before CSS
// loads and globals.css pins light or dark from it (docs/adr/0017).
// viewport-fit=cover: iOS only reports the safe-area insets the bottom bar pads by with it
export const generateViewport = async (): Promise<Viewport> => ({
  colorScheme: colorScheme((await cookies()).get(THEME_COOKIE)?.value),
  themeColor: "#3c1765",
  viewportFit: "cover",
});

// Every chunk reads globalThis (Chrome 71) as it loads; the photo frame has none (docs/adr/0038)
const GLOBAL_THIS = "window.globalThis||(window.globalThis=window)";

// The build ID is read here, on the server: set by `pnpm build`, never a secret (docs/adr/0008).
// The provider inherits the locale and messages from src/lib/i18n/request.ts
const RootLayout = async ({ children }: { children: ReactNode }) => (
  <html lang={await getLocale()} className={`${geistSans.variable} ${geistMono.variable}`}>
    <head>
      {/* Inline in the head, so it runs before the async chunks arrive */}
      <script>{GLOBAL_THIS}</script>
    </head>
    {/* With viewport-fit=cover iOS draws the page under the status bar; Konsta keeps it clear */}
    <body className="flex min-h-dvh flex-col antialiased">
      <AppRoot>
        <NextIntlClientProvider>
          <Providers>
            {/* Up here, so Playing keeps playing on every page, not just in Music */}
            <PlayingProvider>{children}</PlayingProvider>
          </Providers>
          <UpdateBar build={process.env.NEXT_DEPLOYMENT_ID} />
        </NextIntlClientProvider>
      </AppRoot>
    </body>
  </html>
);

export default RootLayout;
