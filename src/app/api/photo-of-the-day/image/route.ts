import { NextResponse } from "next/server";

import { photoImageInput } from "@/features/photo/api/photo-input";
import { getPhotoImage } from "@/features/photo/server/photo";
import { parseInput, withUser } from "@/lib/auth/middleware";

// A Photo Album photo's picture, never any other photo of Immich's (docs/adr/0030, 0034)
export const GET = withUser(async (request: Request) => {
  const input = parseInput({ id: new URL(request.url).searchParams.get("id") }, photoImageInput);
  if (!input.ok) return input.response;
  const picture = await getPhotoImage(input.data.id);
  return picture ?? NextResponse.json({ error: "unavailable" }, { status: 502 });
});
