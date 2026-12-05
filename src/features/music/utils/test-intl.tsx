import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

import { de } from "@/lib/i18n/messages/de";

// Music's own copy of lib/i18n/test-intl.tsx: one shared wrapper for every test exceeds fallow's fan-in limit
/** Test wrapper: renders music's client components with the German messages. */
export const IntlWrapper = ({ children }: { children: ReactNode }) => (
  <NextIntlClientProvider locale="de" messages={de}>
    {children}
  </NextIntlClientProvider>
);
