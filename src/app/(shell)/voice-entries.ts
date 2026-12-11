"use client";

import { useTranslations } from "next-intl";

import { ROUTES } from "@/const/routes";
import { useHistory } from "@/features/music/api/use-history";
import { useSavedPlaylists } from "@/features/music/api/use-saved-playlists";
import { useSavedVideos } from "@/features/music/api/use-saved-videos";
import { watchPath } from "@/features/music/utils/paths";
import { useRecipes } from "@/features/recipes/api/use-recipes";

// A Song carries its video id too: it plays instead of opening
export type Entry = {
  key: string;
  title: string;
  subtitle?: string;
  href: string;
  videoId?: string;
};

/** Everything a Voice Command reaches: the Library's Songs (each once) and Saved Playlists, the Recipes, the settings and the pages. */
export const useVoiceEntries = (): Entry[] => {
  const t = useTranslations();
  const favourites = useSavedVideos().data ?? [];
  const history = useHistory().data ?? [];
  const playlists = useSavedPlaylists().data ?? [];
  const recipes = useRecipes().data ?? [];
  const songs = new Map([...history, ...favourites].map((song) => [song.videoId, song])).values();
  const pages = [
    ["nav.home", ROUTES.music],
    ["nav.library", ROUTES.musicLibrary],
    ["nav.savedVideos", ROUTES.musicLibrary],
    ["nav.playlists", ROUTES.musicPlaylists],
    ["nav.history", ROUTES.musicHistory],
    ["nav.youtube", ROUTES.musicSearch],
    ["nav.recipes", ROUTES.recipes],
    ["nav.profile", ROUTES.profile],
    ["profile.language", ROUTES.profile],
    ["profile.theme", ROUTES.profile],
  ] as const;
  return [
    ...[...songs].map((song) => ({
      key: `song:${song.videoId}`,
      title: song.title,
      subtitle: song.author,
      href: watchPath(song.videoId),
      videoId: song.videoId,
    })),
    ...playlists.map((playlist) => ({
      key: `playlist:${playlist.playlistId}`,
      title: playlist.title,
      subtitle: playlist.author,
      href: `${ROUTES.musicPlaylist}/${playlist.playlistId}`,
    })),
    ...recipes.map((recipe) => ({
      key: `recipe:${recipe.slug}`,
      title: recipe.title,
      href: `${ROUTES.recipes}/${recipe.slug}`,
    })),
    ...pages.map(([label, href]) => ({ key: `page:${label}`, title: t(label), href })),
  ];
};
