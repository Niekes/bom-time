import { cn } from "cn";
import Image from "next/image";

import { videoThumbnail } from "@/features/music/utils/paths";

/** The video's Cover (glossary): its thumbnail, cropped to the box the className gives it. */
export const Cover = ({
  videoId,
  sizes,
  className,
}: {
  videoId: string;
  sizes: string;
  className: string;
}) => (
  <span className={cn("relative shrink-0 overflow-hidden bg-muted", className)}>
    {/* unoptimized: Next's optimizer would fetch the proxy without the session cookie */}
    <Image
      src={videoThumbnail(videoId)}
      alt=""
      fill
      unoptimized
      sizes={sizes}
      className="object-cover"
    />
  </span>
);
