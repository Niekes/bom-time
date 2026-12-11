"use client";

import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";
import { Suspense, use, useState } from "react";

import { AppTile, AppTileNotice } from "@/components/app-tile";
import { ROUTES } from "@/const/routes";
import type { PhotoOfTheDay, PhotoResult } from "@/features/photo/types/photo";

/** Where and when the photo was taken, bottom right, each only when known. */
const Caption = ({ place, takenAt }: Pick<PhotoOfTheDay, "place" | "takenAt">) => {
  const format = useFormatter();
  if (!place && !takenAt) return null;
  return (
    <p className="absolute inset-x-0 bottom-0 grid justify-items-end bg-linear-to-t from-black/60 to-transparent p-4 pt-12 text-right text-sm text-white">
      {place && <span className="font-medium">{place}</span>}
      {takenAt && (
        <time dateTime={takenAt.slice(0, 10)}>
          {/* The camera's own date, written as UTC, so no time zone moves it to another day */}
          {format.dateTime(new Date(takenAt), { dateStyle: "long", timeZone: "UTC" })}
        </time>
      )}
    </p>
  );
};

/** The whole photo, never cropped, over a blurred copy of itself that fills the Tile. */
const Picture = ({ photo, onError }: { photo: PhotoOfTheDay; onError: () => void }) => {
  const t = useTranslations();
  // unoptimized: Next's optimizer would fetch the route without the session cookie
  const image = {
    src: `${ROUTES.photoOfTheDayImageApi}?id=${photo.id}`,
    fill: true,
    unoptimized: true,
    sizes: "100vw",
    // Home's one picture leads the page: fetched at once, not when lazy loading gets to it
    loading: "eager",
    fetchPriority: "high",
  } as const;
  return (
    <>
      <Image {...image} alt="" className="scale-110 object-cover blur-2xl" />
      <Image {...image} alt={t("photo.alt")} className="object-contain" onError={onError} />
      <Caption place={photo.place} takenAt={photo.takenAt} />
    </>
  );
};

const Loaded = ({ photo }: { photo: Promise<PhotoResult> }) => {
  const t = useTranslations();
  const result = use(photo);
  const [broken, setBroken] = useState(false);
  return (
    <AppTile title={t("photo.title")}>
      {result.ok && !broken ? (
        <Picture
          photo={result.photo}
          onError={() => {
            setBroken(true);
          }}
        />
      ) : (
        <AppTileNotice>{t("photo.unavailable")}</AppTileNotice>
      )}
    </AppTile>
  );
};

/**
 * Home's Photo of the Day (docs/adr/0030), as the server finds it: the placeholder fills its
 * Tile until then, and a notice says when Immich has none or its picture does not come. Nothing
 * Offline.
 */
export const PhotoPanel = ({ photo }: { photo: Promise<PhotoResult> }) => {
  const t = useTranslations();
  return (
    <Suspense fallback={<AppTile title={t("photo.title")} loading />}>
      <Loaded photo={photo} />
    </Suspense>
  );
};
