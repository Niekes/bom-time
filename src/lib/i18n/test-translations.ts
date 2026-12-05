import { createTranslator } from "next-intl";

import { de } from "./messages/de";

/** Test stand-in for next-intl/server's getTranslations, which only runs in React Server Components. */
export const germanTranslations = () =>
  Promise.resolve(createTranslator({ locale: "de", messages: de }));
