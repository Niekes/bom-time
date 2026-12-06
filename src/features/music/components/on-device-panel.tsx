"use client";

import { useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";

import { ROUTES } from "@/const/routes";
import { localCopyKey } from "@/features/music/api/local-copy-store";
import { VideoCard } from "@/features/music/components/search-results";
import { VideoGridSkeleton } from "@/features/music/components/skeletons";
import { removeLocalCopy, useLocalCopies } from "@/features/music/hooks/use-local-copies";
import { formatBytes } from "@/features/music/utils/bytes";
import { queryKeys } from "@/lib/query-keys";

/** The space Bom Time uses on the phone and what is left, read again as copies come and go. */
const StorageLine = ({ count }: { count: number }) => {
  const t = useTranslations();
  const format = useFormatter();
  const estimate = useQuery({
    queryKey: queryKeys.music.storage(count).queryKey,
    queryFn: () => navigator.storage.estimate(),
  });
  if (!estimate.data) return null;
  const { usage = 0, quota = 0 } = estimate.data;
  return (
    <p className="mb-4 text-sm text-muted-foreground">
      {t("music.storage", {
        used: formatBytes(format, usage),
        free: formatBytes(format, quota - usage),
      })}
    </p>
  );
};

/** The Local Copies on this phone, each with its size (or how far it is) and a delete button. */
export const OnDevicePanel = () => {
  const t = useTranslations();
  const format = useFormatter();
  const { copies } = useLocalCopies();

  if (!copies) return <VideoGridSkeleton />;
  return (
    <>
      <StorageLine count={copies.length} />
      {copies.length === 0 ? (
        <p>{t("music.onDeviceEmpty")}</p>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {copies.map((copy) => (
            <li key={localCopyKey(copy)} className="grid gap-2">
              <VideoCard
                video={{
                  ...copy,
                  type: "video",
                  published: 0,
                  thumbnail: `${ROUTES.musicStream}/vi/${copy.videoId}/mqdefault.jpg`,
                }}
                detail={
                  copy.stored === copy.size
                    ? t("music.keptKind", {
                        kind: copy.kind,
                        size: formatBytes(format, copy.stored),
                      })
                    : t("music.keptPartly", {
                        kind: copy.kind,
                        share: copy.size ? copy.stored / copy.size : 0,
                      })
                }
              />
              <button
                type="button"
                aria-label={t("music.removeFromDevice", { title: copy.title })}
                onClick={() => {
                  void removeLocalCopy(copy);
                }}
                className="justify-self-start text-sm text-muted-foreground underline hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {t("music.remove")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};
