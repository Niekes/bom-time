"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { DownloadKind } from "@/features/music/api/download-input";
import { fetchDownloads, startDownload } from "@/features/music/api/saved-progress";
import { queryKeys } from "@/lib/query-keys";

/** The video's Downloads; polls while the server is building one. */
export const useDownloads = (videoId: string, enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.music.downloads(videoId).queryKey,
    queryFn: () => fetchDownloads(videoId),
    enabled,
    refetchInterval: ({ state }) =>
      state.data?.video?.state === "building" || state.data?.audio?.state === "building"
        ? 3000
        : false,
  });

/** Starts building a Download on the server. */
export const useStartDownload = (videoId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (kind: DownloadKind) => startDownload(videoId, kind),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.music.downloads(videoId).queryKey }),
  });
};
