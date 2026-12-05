export const ROUTES = {
  home: "/",
  signIn: "/sign-in",
  signUp: "/sign-up",
  dashboard: "/dashboard",
  profile: "/dashboard/profile",
  music: "/music",
  musicWatch: "/music/watch",
  musicSearch: "/music/search",
  musicChannel: "/music/channel",
  // The authenticated proxy to Invidious (ADR 0006)
  musicStream: "/api/music/stream",
  musicSearchApi: "/api/music/search",
  // + /<channel id>/videos
  musicChannelApi: "/api/music/channel",
} as const;
