import type { ReactNode } from "react";

import { PreloadPlayer } from "@/features/music/components/preload-player";

// The tab bar is the shell's: a second mount here would rebuild it on every switch to Profile
const MusicLayout = ({ children }: { children: ReactNode }) => (
  <>
    {children}
    <PreloadPlayer />
  </>
);

export default MusicLayout;
