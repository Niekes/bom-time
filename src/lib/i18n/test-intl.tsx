import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

import { de } from "./messages/de";

/** Test wrapper: renders client components with the German messages. */
export const IntlWrapper = ({ children }: { children: ReactNode }) => (
  <NextIntlClientProvider locale="de" messages={de}>
    {children}
  </NextIntlClientProvider>
);
