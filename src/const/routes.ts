export const ROUTES = {
  home: "/",
  signIn: "/sign-in",
  signUp: "/sign-up",
  // Public: the page the service worker serves Offline (ADR 0012)
  offline: "/offline",
  profile: "/dashboard/profile",
  music: "/music",
  musicWatch: "/music/watch",
  musicSearch: "/music/search",
  musicChannel: "/music/channel",
  // The Library opens on the Saved Playlists; its other sections sit below it
  musicLibrary: "/music/library",
  musicSavedVideos: "/music/library/favorites",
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
  // + /<video id>: the video's Cover image, 404 for none (docs/adr/0022)
  musicCoverApi: "/api/music/cover",
  // + /<video id>?list=<list id>: what Playing needs to play the video
  musicPlayingApi: "/api/music/playing",
  // + /<video id> to add or remove
  musicSavedVideosApi: "/api/music/saved-videos",
  // + /<playlist id> to save or remove
  musicPlaylistsApi: "/api/music/playlists",
  // + /<video id> for what the server can build, + /<video id>/<video|audio> to build (PUT) or
  // copy (GET): the file a Local Copy is copied from (ADR 0009)
  musicDownloadApi: "/api/music/download",
} as const;
