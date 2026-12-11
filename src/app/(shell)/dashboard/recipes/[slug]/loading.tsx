import { AppPage } from "@/components/app-page";
import { ROUTES } from "@/const/routes";
import { RecipeSkeleton } from "@/features/recipes/components/recipe-skeletons";

// Shown the moment a Recipe is tapped, while the server still reads it
const Loading = () => (
  <AppPage title={null} back={ROUTES.recipes}>
    <RecipeSkeleton />
  </AppPage>
);

export default Loading;
