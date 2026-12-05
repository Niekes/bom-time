import Image from "next/image";
import { useTranslations } from "next-intl";

import { ChannelVideos } from "@/features/music/components/channel-videos";
import { SubscribeButton } from "@/features/music/components/subscribe-button";
import { VideoDescription } from "@/features/music/components/video-description";
import type { Channel } from "@/features/music/types/channel";

/** The channel view: avatar, subscribers and description, then its latest videos. */
export const ChannelPanel = ({ channel }: { channel: Channel }) => {
  const t = useTranslations();
  return (
    <>
      <div className="mb-8 flex items-start gap-4">
        <div className="size-20 shrink-0 overflow-hidden rounded-full bg-muted">
          {/* unoptimized: Next's optimizer would fetch the proxy without the session cookie */}
          {channel.thumbnail && (
            <Image src={channel.thumbnail} alt="" width={80} height={80} unoptimized />
          )}
        </div>
        <div className="grid min-w-0 gap-2">
          <p className="text-sm text-muted-foreground">
            {t("music.subscribers", { count: channel.subCount })}
          </p>
          <div>
            <SubscribeButton channel={channel} />
          </div>
          <VideoDescription text={channel.description} />
        </div>
      </div>
      <h2 className="mb-4 text-lg font-semibold">{t("music.videos")}</h2>
      <ChannelVideos channelId={channel.channelId} />
    </>
  );
};
