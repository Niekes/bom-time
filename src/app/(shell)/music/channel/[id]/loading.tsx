import { AppPage } from "@/components/app-page";
import { ROUTES } from "@/const/routes";
import { ChannelSkeleton } from "@/features/music/components/skeletons";

// Shown the moment a link is clicked, while the server still waits on YouTube
const Loading = () => (
  <AppPage title={null} back={ROUTES.music} className="max-w-5xl">
    <ChannelSkeleton />
  </AppPage>
);

export default Loading;
