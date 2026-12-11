import { NextResponse } from "next/server";
import { getLocale } from "next-intl/server";

import { listRecipes } from "@/features/recipes/server/recipes";
import { withUser } from "@/lib/auth/middleware";

/** Every Recipe's title in the reader's Language, for the Voice Command. */
export const GET = withUser(async () => NextResponse.json(await listRecipes(await getLocale())));
