import { z } from "zod";

import { LOCALES } from "@/lib/i18n/config";

export const localeInput = z.object({ locale: z.enum(LOCALES) });

export type LocaleInput = z.infer<typeof localeInput>;
