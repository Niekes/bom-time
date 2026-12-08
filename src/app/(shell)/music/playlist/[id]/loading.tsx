import { AppPage } from "@/components/app-page";
import { ROUTES } from "@/const/routes";
import { ListSkeleton } from "@/features/music/components/skeletons";

// Shown the moment a link is clicked, while the server still waits on YouTube
const Loading = () => (
  <AppPage title={null} back={ROUTES.musicPlaylists}>
    <ListSkeleton />
  </AppPage>
);

export default Loading;
