import "@/app/globals.css";

import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import type { ReactNode } from "react";

import { Providers } from "@/app/providers";
import { UpdateBar } from "@/features/update/components/update-bar";

export const metadata: Metadata = {
  title: "Bom Time",
  appleWebApp: { title: "Bom Time" },
};

// Renders <meta name="color-scheme"> so the canvas is themed before CSS loads.
export const viewport: Viewport = { colorScheme: "light dark", themeColor: "#c2532d" };

// The build ID is read here, on the server: set by `pnpm build`, never a secret (docs/adr/0008).
// The provider inherits the locale and messages from src/lib/i18n/request.ts
const RootLayout = async ({ children }: { children: ReactNode }) => (
  <html lang={await getLocale()}>
    <body className="flex min-h-dvh flex-col antialiased">
      <NextIntlClientProvider>
        <Providers>{children}</Providers>
        <UpdateBar build={process.env.NEXT_DEPLOYMENT_ID} />
      </NextIntlClientProvider>
    </body>
  </html>
);

export default RootLayout;
