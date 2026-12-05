import type { Locale } from "./config";
import type { Messages } from "./messages/de";

// Types every t("…") key and useLocale() against the German source messages
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: Messages;
  }
}
