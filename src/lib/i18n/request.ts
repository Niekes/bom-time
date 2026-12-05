import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import { isLocale, LOCALE_COOKIE, negotiateLocale } from "./config";
import { de } from "./messages/de";
import { pt } from "./messages/pt";

const MESSAGES = { de, "pt-PT": pt };

// The cookie mirrors a signed-in user's stored locale (src/proxy.ts); visitors get Accept-Language
const requestConfig = getRequestConfig(async () => {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const cookie = cookieStore.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(cookie) ? cookie : negotiateLocale(headerList.get("accept-language"));
  return { locale, messages: MESSAGES[locale] };
});

export default requestConfig;
