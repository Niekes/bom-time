"use client";

import { useTranslations } from "next-intl";

import { PROFILE_SECTIONS, ROUTES } from "@/const/routes";
import { useHistory } from "@/features/music/api/use-history";
import { useSavedPlaylists } from "@/features/music/api/use-saved-playlists";
import { useSavedVideos } from "@/features/music/api/use-saved-videos";
import { watchPath } from "@/features/music/utils/paths";
import { useRecipes } from "@/features/recipes/api/use-recipes";

type Entry = {
  kind: "song" | "playlist" | "recipe" | "setting";
  title: string;
  subtitle?: string;
  href: string;
};

/** Everything the Search looks through: the Library's Songs (each once) and Saved Playlists, the Recipes and two settings. */
export const useSearchEntries = (): Entry[] => {
  const t = useTranslations();
  const favourites = useSavedVideos().data ?? [];
  const history = useHistory().data ?? [];
  const playlists = useSavedPlaylists().data ?? [];
  const recipes = useRecipes().data ?? [];
  const songs = new Map(
    [...history, ...favourites].map((song) => [song.videoId, song] as const),
  ).values();
  return [
    ...[...songs].map((song) => ({
      kind: "song" as const,
      title: song.title,
      subtitle: song.author,
      href: watchPath(song.videoId),
    })),
    ...playlists.map((playlist) => ({
      kind: "playlist" as const,
      title: playlist.title,
      subtitle: playlist.author,
      href: `${ROUTES.musicPlaylist}/${playlist.playlistId}`,
    })),
    ...recipes.map((recipe) => ({
      kind: "recipe" as const,
      title: recipe.title,
      href: `${ROUTES.recipes}/${recipe.slug}`,
    })),
    ...(["language", "theme"] as const).map((section) => ({
      kind: "setting" as const,
      title: t(`profile.${section}`),
      href: `${ROUTES.profile}#${PROFILE_SECTIONS[section]}`,
    })),
  ];
};
