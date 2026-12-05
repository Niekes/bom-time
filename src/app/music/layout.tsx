import type { ReactNode } from "react";
import { Suspense } from "react";

import DashboardLayout, { metadata as dashboardMetadata } from "@/app/dashboard/layout";
import { SearchBox } from "@/features/music/components/search-box";

// Music shares the signed-in header with the dashboard, plus a search box on every page
export const metadata = dashboardMetadata;

const MusicLayout = ({ children }: { children: ReactNode }) => (
  <DashboardLayout>
    {/* useSearchParams needs a Suspense boundary */}
    <Suspense>
      <SearchBox />
    </Suspense>
    {children}
  </DashboardLayout>
);

export default MusicLayout;
