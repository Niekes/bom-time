export const LOCALES = ["de", "pt-BR"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "de";

// next-intl's default cookie name; it mirrors the user's locale stored in the database
export const LOCALE_COOKIE = "NEXT_LOCALE";
export const LOCALE_COOKIE_OPTIONS = {
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
  sameSite: "lax",
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
} as const;

export const isLocale = (value: unknown): value is Locale => LOCALES.some((l) => l === value);

/** The locale for a visitor without a cookie: the first German or Portuguese tag wins, else German. */
// shortcut: reads tags in header order and ignores q-values (browsers send them sorted), parse q if that ever matters
export const negotiateLocale = (acceptLanguage: string | null | undefined): Locale => {
  const language = (acceptLanguage ?? "")
    .split(",")
    .map((tag) => /^\s*(de|pt)\b/i.exec(tag)?.[1]?.toLowerCase())
    .find(Boolean);
  return language === "pt" ? "pt-BR" : DEFAULT_LOCALE;
};

/** A signed-in user's locale comes through the cookie (src/proxy.ts); a visitor's from the browser. */
export const requestLocale = (
  cookie: string | null | undefined,
  acceptLanguage: string | null | undefined,
) => (isLocale(cookie) ? cookie : negotiateLocale(acceptLanguage));
