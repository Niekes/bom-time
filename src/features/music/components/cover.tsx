import { cn } from "cn";
import Image from "next/image";
import { useState } from "react";

import { videoCover, videoThumbnail } from "@/features/music/utils/paths";

/**
 * The video's Cover (glossary), cropped to the box the className gives it: the thumbnail until the
 * record's artwork loads over it; when there is none, the thumbnail stays.
 */
export const Cover = ({
  videoId,
  sizes,
  className,
  onCover,
}: {
  videoId: string;
  sizes: string;
  className: string;
  /** Called once the record's artwork has loaded, not for the thumbnail */
  onCover?: (videoId: string) => void;
}) => {
  const [loaded, setLoaded] = useState<string | null>(null);
  return (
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
      <Image
        key={videoId}
        src={videoCover(videoId)}
        alt=""
        fill
        unoptimized
        // Eager: the Playing View sits closed below the screen, and Now Playing waits for this load
        loading="eager"
        sizes={sizes}
        className={cn("object-cover", loaded !== videoId && "opacity-0")}
        onLoad={() => {
          setLoaded(videoId);
          onCover?.(videoId);
        }}
      />
    </span>
  );
};
