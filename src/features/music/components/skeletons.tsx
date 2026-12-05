import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { AppSkeleton } from "@/components/app-skeleton";

const ROWS = [0, 1, 2, 3, 4, 5];

// Says "loading" to screen readers; the placeholders inside are hidden from them
const Loading = ({ children }: { children: ReactNode }) => {
  const t = useTranslations();
  return (
    <output className="block">
      <span className="sr-only">{t("music.loading")}</span>
      {children}
    </output>
  );
};

/** Placeholders shaped like a grid of video cards. */
export const VideoGridSkeleton = () => (
  <Loading>
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {ROWS.map((row) => (
        <div key={row} className="grid gap-2">
          <AppSkeleton className="aspect-video" />
          <AppSkeleton className="h-5 w-4/5" />
          <AppSkeleton className="h-4 w-1/2" />
        </div>
      ))}
    </div>
  </Loading>
);

/** Placeholders shaped like a list of rows: channels, playlists or a list's videos. */
export const ListSkeleton = () => (
  <Loading>
    <div className="grid gap-3">
      {ROWS.map((row) => (
        <div key={row} className="flex items-center gap-3">
          <AppSkeleton className="aspect-video w-28 shrink-0" />
          <div className="grid flex-1 gap-2">
            <AppSkeleton className="h-4 w-3/5" />
            <AppSkeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  </Loading>
);

/** Placeholders shaped like the channel view: avatar and details, then its videos. */
export const ChannelSkeleton = () => (
  <>
    <div className="mb-8 flex items-start gap-4">
      <AppSkeleton className="size-20 shrink-0 rounded-full" />
      <div className="grid flex-1 gap-2">
        <AppSkeleton className="h-4 w-1/4" />
        <AppSkeleton className="h-8 w-28" />
      </div>
    </div>
    <VideoGridSkeleton />
  </>
);
