import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { type ReactNode, useState } from "react";

import { de } from "@/lib/i18n/messages/de";

// Weather's own test wrapper, like music's test-intl.tsx: one shared wrapper for every test exceeds fallow's fan-in limit
/** Test wrapper: renders weather's client components with the German messages and a fresh query client. */
export const WeatherTestWrapper = ({ children }: { children: ReactNode }) => {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="de" messages={de}>
        {children}
      </NextIntlClientProvider>
    </QueryClientProvider>
  );
};
