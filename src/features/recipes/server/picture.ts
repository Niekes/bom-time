import type { PictureSize } from "@/features/recipes/api/recipe-input";
import { pictureAssetOf } from "@/features/recipes/server/recipes";
import { env } from "@/lib/env";

/**
 * A Recipe's picture from Immich (docs/adr/0033), or null: no picture, Immich not set up,
 * unreachable or failing. Only asset ids stored on a recipe are ever fetched. Each user's key
 * sees only their own library, so the keys are tried in turn.
 */
export const recipePicture = async (slug: string, size: PictureSize) => {
  const keys = (env.IMMICH_API_KEYS ?? "")
    .split(",")
    .map((key) => key.trim())
    .filter(Boolean);
  if (!env.IMMICH_URL || keys.length === 0) return null;
  const assetId = await pictureAssetOf(slug);
  if (!assetId) return null;
  for (const key of keys) {
    const response = await fetch(`${env.IMMICH_URL}/api/assets/${assetId}/thumbnail?size=${size}`, {
      headers: { "x-api-key": key },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
    const type = response?.ok ? response.headers.get("content-type") : null;
    if (response?.body && type?.startsWith("image/")) return { body: response.body, type };
    // An unread body keeps its connection busy
    void response?.body?.cancel();
  }
  return null;
};
