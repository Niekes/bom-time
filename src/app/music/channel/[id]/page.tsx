import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { AppPage } from "@/components/app-page";
import { ROUTES } from "@/const/routes";
import { ChannelPanel } from "@/features/music/components/channel-panel";
import { getChannel } from "@/features/music/server/channel";

const ChannelPage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const [result, t] = await Promise.all([getChannel(id), getTranslations()]);
  if (!result.ok) {
    if (result.reason === "notFound") notFound();
    return (
      <AppPage title={t("music.title")} back={ROUTES.music}>
        <p role="alert">{t("music.upstream")}</p>
      </AppPage>
    );
  }
  return (
    <AppPage title={result.channel.name} back={ROUTES.music} className="max-w-5xl">
      <ChannelPanel channel={result.channel} />
    </AppPage>
  );
};

export default ChannelPage;
