// shaka touches window on import, so it loads in the browser only
export const loadShaka = () => import("shaka-player/dist/shaka-player.ui");
