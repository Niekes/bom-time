// System follows the device (docs/adr/0017)
export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];
export const DEFAULT_THEME: Theme = "system";

// Mirrors the user's theme stored in the database, like the locale cookie
export const THEME_COOKIE = "theme";

export const isTheme = (value: unknown): value is Theme => THEMES.some((t) => t === value);

/** The <meta name="color-scheme"> content globals.css keys off: both schemes for System. */
export const colorScheme = (cookie: string | undefined) =>
  isTheme(cookie) && cookie !== "system" ? cookie : "light dark";
