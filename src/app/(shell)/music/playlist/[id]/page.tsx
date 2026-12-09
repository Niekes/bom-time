import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { AppPage } from "@/components/app-page";
import { ROUTES } from "@/const/routes";
import { playlistIdParam } from "@/features/music/api/saved-playlist-input";
import { PlaylistPanel } from "@/features/music/components/playlist-panel";
import { UnsaveGonePlaylistButton } from "@/features/music/components/save-playlist-button";
import { getPlaylist, MAX_PLAYLIST_VIDEOS } from "@/features/music/server/playlist";

const PlaylistPage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!playlistIdParam.safeParse(id).success) notFound();
  const [result, t] = await Promise.all([getPlaylist(id), getTranslations()]);
  if (!result.ok) {
    return (
      <AppPage title={t("music.playlist")} back={ROUTES.musicPlaylists}>
        <div className="grid justify-items-start gap-4">
          <p role="alert">{t("music.playlistUnavailable")}</p>
          <UnsaveGonePlaylistButton playlistId={id} />
        </div>
      </AppPage>
    );
  }
  const { playlist } = result;
  return (
    <AppPage title={playlist.title} back={ROUTES.musicPlaylists}>
      <PlaylistPanel
        playlist={playlist}
        cappedAt={playlist.videoCount > MAX_PLAYLIST_VIDEOS ? MAX_PLAYLIST_VIDEOS : null}
      />
    </AppPage>
  );
};

export default PlaylistPage;
