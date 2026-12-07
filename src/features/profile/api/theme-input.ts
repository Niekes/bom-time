import { z } from "zod";

import { THEMES } from "@/lib/theme";

export const themeInput = z.object({ theme: z.enum(THEMES) });

export type ThemeInput = z.infer<typeof themeInput>;
