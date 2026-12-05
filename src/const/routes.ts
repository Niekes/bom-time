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
  musicHistory: "/music/history",
  musicSubscriptions: "/music/subscriptions",
  // The authenticated proxy to Invidious (ADR 0006)
  musicStream: "/api/music/stream",
  musicSearchApi: "/api/music/search",
  // + /<channel id>/videos
  musicChannelApi: "/api/music/channel",
  // + /<video id> for one entry
  musicProgressApi: "/api/music/progress",
  // + /<channel id> to subscribe or unsubscribe
  musicSubscriptionsApi: "/api/music/subscriptions",
  musicFeedApi: "/api/music/feed",
} as const;
