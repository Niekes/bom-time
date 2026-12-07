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
  musicSavedVideos: "/music/library/songs",
  musicSubscriptions: "/music/library/subscriptions",
  musicHistory: "/music/library/history",
  musicOnDevice: "/music/library/on-device",
  // + /<playlist id>
  musicPlaylist: "/music/playlist",
  // + /<folder id>
  musicFolder: "/music/folder",
  // The authenticated proxy to Invidious (ADR 0006)
  musicStream: "/api/music/stream",
  musicSearchApi: "/api/music/search",
  musicSuggestionsApi: "/api/music/search/suggestions",
  // + /<channel id>/videos
  musicChannelApi: "/api/music/channel",
  // + /<video id> for one entry
  musicProgressApi: "/api/music/progress",
  // + /<channel id> to subscribe or unsubscribe
  musicSubscriptionsApi: "/api/music/subscriptions",
  musicFeedApi: "/api/music/feed",
  // + /<video id>?list=<list id>: what Playing needs to play the video
  musicPlayingApi: "/api/music/playing",
  // + /<video id> to add, move (PATCH) or remove
  musicSavedVideosApi: "/api/music/saved-videos",
  // + /<playlist id> to save, move (PATCH) or remove
  musicPlaylistsApi: "/api/music/playlists",
  // + /<folder id> to move (PATCH) or delete
  musicFoldersApi: "/api/music/folders",
  // + /<video id> for its Downloads, + /<video id>/<video|audio> to build (PUT) or save (GET)
  musicDownloadApi: "/api/music/download",
} as const;
