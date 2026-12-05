import { createTranslator, NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

import { DEFAULT_LOCALE } from "./config";
import { de } from "./messages/de";

/** Test wrapper: renders client components with the German messages. */
export const IntlWrapper = ({ children }: { children: ReactNode }) => (
  <NextIntlClientProvider locale={DEFAULT_LOCALE} messages={de}>
    {children}
  </NextIntlClientProvider>
);

/** Test stand-in for next-intl/server's getTranslations, which only runs in React Server Components. */
export const germanTranslations = () =>
  Promise.resolve(createTranslator({ locale: DEFAULT_LOCALE, messages: de }));
