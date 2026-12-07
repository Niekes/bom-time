import type { ReactNode } from "react";

import DashboardLayout, { metadata as dashboardMetadata } from "@/app/dashboard/layout";
import { PreloadPlayer } from "@/features/music/components/preload-player";

// Music shares the signed-in shell, whose tab bar holds its Feed, Search and Library
export const metadata = dashboardMetadata;

const MusicLayout = ({ children }: { children: ReactNode }) => (
  <DashboardLayout>
    {children}
    <PreloadPlayer />
  </DashboardLayout>
);

export default MusicLayout;
