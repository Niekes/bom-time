import { NextResponse } from "next/server";

import { pictureSize, recipeSlugParam } from "@/features/recipes/api/recipe-input";
import { recipePicture } from "@/features/recipes/server/picture";
import { forParam, withUser } from "@/lib/auth/middleware";

/** A Recipe's picture from Immich behind the login, so the browser never talks to Immich (docs/adr/0027). */
export const GET = withUser(
  forParam("slug", recipeSlugParam, async (request, _userId, slug) => {
    const size = pictureSize.parse(new URL(request.url).searchParams.get("size"));
    const picture = await recipePicture(slug, size);
    if (!picture) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return new Response(picture.body, {
      headers: {
        "Content-Type": picture.type,
        // A day: the slug's URL stays when its picture is swapped
        "Cache-Control": "private, max-age=86400",
      },
    });
  }),
);
