export const ROUTES = {
  home: "/",
  signIn: "/sign-in",
  signUp: "/sign-up",
  dashboard: "/dashboard",
  profile: "/dashboard/profile",
  music: "/music",
  musicWatch: "/music/watch",
  musicSearch: "/music/search",
  // The authenticated proxy to Invidious (ADR 0006)
  musicStream: "/api/music/stream",
  musicSearchApi: "/api/music/search",
} as const;
