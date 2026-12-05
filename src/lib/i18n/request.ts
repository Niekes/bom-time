import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import { LOCALE_COOKIE, requestLocale } from "./config";
import { de } from "./messages/de";
import { pt } from "./messages/pt";

const MESSAGES = { de, "pt-BR": pt };

const requestConfig = getRequestConfig(async () => {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const locale = requestLocale(
    cookieStore.get(LOCALE_COOKIE)?.value,
    headerList.get("accept-language"),
  );
  return { locale, messages: MESSAGES[locale] };
});

export default requestConfig;
