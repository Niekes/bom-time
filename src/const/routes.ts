export const ROUTES = {
  home: "/",
  signIn: "/sign-in",
  signUp: "/sign-up",
  // Public: the page the service worker serves Offline (ADR 0012)
  offline: "/offline",
  profile: "/dashboard/profile",
  // + /<slug> for one Recipe
  recipes: "/dashboard/recipes",
  // Every Recipe's title; + /<slug>/picture?size=<thumbnail|preview>: the Recipe Picture from Immich (ADR 0033)
  recipesApi: "/api/recipes",
  music: "/music",
  musicWatch: "/music/watch",
  musicSearch: "/music/search",
  musicChannel: "/music/channel",
  // The Library opens on the Favourites; its other sections sit below it
  musicLibrary: "/music/library",
  musicPlaylists: "/music/library/playlists",
  musicHistory: "/music/library/history",
  musicOnDevice: "/music/library/on-device",
  // + /<playlist id>
  musicPlaylist: "/music/playlist",
  // The authenticated proxy to Invidious (ADR 0006)
  musicStream: "/api/music/stream",
  musicSearchApi: "/api/music/search",
  musicSuggestionsApi: "/api/music/search/suggestions",
  // + /<channel id>/videos
  musicChannelApi: "/api/music/channel",
  // + /<video id> for one entry
  musicProgressApi: "/api/music/progress",
  // + /<video id>?list=<list id>: what Playing needs to play the video
  musicPlayingApi: "/api/music/playing",
  // + /<video id> to add or remove
  musicSavedVideosApi: "/api/music/saved-videos",
  // + /<playlist id> to save or remove
  musicPlaylistsApi: "/api/music/playlists",
  // + /<video id> for what the server can build, + /<video id>/<video|audio> to build (PUT) or
  // copy (GET): the file a Local Copy is copied from (ADR 0009)
  musicDownloadApi: "/api/music/download",
  // + ?day=<YYYY-MM-DD>: that day's Photo of the Day
  photoOfTheDayImageApi: "/api/photo-of-the-day/image",
} as const;

/** The Profile sections the Search jumps to, as `${ROUTES.profile}#<section>` */
export const PROFILE_SECTIONS = { language: "language", theme: "theme" } as const;
