"use client";

import "@/app/globals.css";

import { NextIntlClientProvider, useTranslations } from "next-intl";

import ErrorPage from "@/app/error";
import { DEFAULT_LOCALE } from "@/lib/i18n/config";
import { de } from "@/lib/i18n/messages/de";

const ErrorTitle = () => <title>{useTranslations()("errors.title")}</title>;

// Replaces the root layout when it fails, so it brings its own <html>, styles and messages;
// the user's locale is unknown here, so it speaks the default language
const GlobalError = ({ retry }: { retry: () => void }) => (
  <html lang={DEFAULT_LOCALE}>
    <body className="flex min-h-dvh flex-col antialiased">
      <NextIntlClientProvider locale={DEFAULT_LOCALE} messages={de}>
        <ErrorTitle />
        <ErrorPage retry={retry} />
      </NextIntlClientProvider>
    </body>
  </html>
);

export default GlobalError;
