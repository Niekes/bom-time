import { NextResponse } from "next/server";

import { pictureSize, recipeSlugParam } from "@/features/recipes/api/recipe-input";
import { recipePicture } from "@/features/recipes/server/picture";
import { forParam, withUser } from "@/lib/auth/middleware";

/** A Recipe's picture from Immich behind the login, so the browser never talks to Immich (docs/adr/0033). */
export const GET = withUser(
  forParam("slug", recipeSlugParam, async (request, _userId, slug) => {
    const size = pictureSize.parse(new URL(request.url).searchParams.get("size"));
    const picture = await recipePicture(slug, size);
    if (!picture) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return new Response(picture.body, {
      headers: {
        "Content-Type": picture.type,
        // A year: the page asks with the asset id in the address, so another picture is another address.
        // shortcut: a picture edited in Immich keeps its id and stays stale for up to a year; put
        // Immich's checksum in the address if that bites
        "Cache-Control": "private, max-age=31536000, immutable",
      },
    });
  }),
);
