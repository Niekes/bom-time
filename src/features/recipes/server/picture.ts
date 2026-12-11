import { Agent, fetch as undiciFetch, ProxyAgent } from "undici";

import type { PictureSize } from "@/features/recipes/api/recipe-input";
import { pictureAssetOf } from "@/features/recipes/server/recipes";
import { env } from "@/lib/env";

const immichAgent = env.IMMICH_PROXY ? new ProxyAgent(env.IMMICH_PROXY) : new Agent();

/**
 * A Recipe's picture from Immich, in the tailnet (docs/adr/0027), or null: no picture, Immich not
 * configured, unreachable or failing. Only asset ids stored on a recipe are ever fetched.
 */
export const recipePicture = async (slug: string, size: PictureSize) => {
  if (!env.IMMICH_URL || !env.IMMICH_API_KEY) return null;
  const assetId = await pictureAssetOf(slug);
  if (!assetId) return null;
  const response = await undiciFetch(
    `${env.IMMICH_URL}/api/assets/${assetId}/thumbnail?size=${size}`,
    {
      headers: { "x-api-key": env.IMMICH_API_KEY },
      dispatcher: immichAgent,
      signal: AbortSignal.timeout(10_000),
    },
  ).catch(() => null);
  const type = response?.ok ? response.headers.get("content-type") : null;
  // undici's body is the platform's stream at runtime; only its typings differ
  if (response && type?.startsWith("image/")) {
    return { body: response.body as ReadableStream<Uint8Array>, type };
  }
  // An unread body keeps its connection through the proxy busy
  void response?.body?.cancel();
  return null;
};
