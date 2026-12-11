"use client";

import { cn } from "cn";
import { ChefHat } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { ROUTES } from "@/const/routes";
import type { PictureSize } from "@/features/recipes/api/recipe-input";

// The app's own route already sends Immich's sized picture: nothing for Next to optimise. The asset
// id only tells pictures apart, so the browser may keep each for good; the route ignores it
const pictureUrl = (slug: string, size: string, asset: string) =>
  `${ROUTES.recipesApi}/${slug}/picture?size=${size}&v=${asset}`;

/**
 * A Recipe's picture from Immich through the app (docs/adr/0033), or a chef's hat without one or
 * when it cannot be loaded. Decorative: the recipe's title stands next to it.
 */
export const RecipePicture = ({
  slug,
  pictureAssetId,
  size,
  className,
}: {
  slug: string;
  pictureAssetId: string | null;
  size: PictureSize;
  className?: string;
}) => {
  const [failed, setFailed] = useState(false);
  if (!pictureAssetId || failed) {
    return (
      <div
        aria-hidden
        className={cn("flex items-center justify-center bg-muted text-muted-foreground", className)}
      >
        <ChefHat />
      </div>
    );
  }
  return (
    <Image
      src={pictureUrl(slug, size, pictureAssetId)}
      alt=""
      unoptimized
      className={cn("object-cover", className)}
      // The preview leads its page; thumbnails wait until a list scrolls to them (next/image's default)
      {...(size === "preview"
        ? { width: 1440, height: 1080, fetchPriority: "high", loading: "eager" }
        : { width: 56, height: 56 })}
      onError={() => {
        setFailed(true);
      }}
    />
  );
};
