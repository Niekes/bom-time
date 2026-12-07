"use client";

import { useTranslations } from "next-intl";

import { useHistory } from "@/features/music/api/use-history";
import { asVideo } from "@/features/music/components/history-panel";
import { VideoCard } from "@/features/music/components/search-results";

const SHOWN = 10;

/** The last videos the user played, a row that swipes sideways; nothing until there are some. */
export const RecentlyPlayed = () => {
  const t = useTranslations();
  const history = useHistory();
  const entries = history.data?.slice(0, SHOWN) ?? [];
  if (entries.length === 0) return null;
  return (
    <section aria-labelledby="recently-played" className="mb-8 grid gap-3">
      <h2 id="recently-played" className="text-lg font-semibold">
        {t("music.recentlyPlayed")}
      </h2>
      <ul className="flex snap-x gap-4 overflow-x-auto pb-2">
        {entries.map((entry) => (
          <li key={entry.videoId} className="w-40 shrink-0 snap-start">
            <VideoCard video={asVideo(entry)} detail={entry.author} />
          </li>
        ))}
      </ul>
    </section>
  );
};
