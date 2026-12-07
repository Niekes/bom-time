"use client";

import Image from "next/image";
import { useState } from "react";

import { videoCover, videoThumbnail } from "@/features/music/utils/paths";

type Props = {
  videoId: string;
  /** The rendered width, for the browser's pick */
  sizes: string;
  /** Where it sits and how wide; the picture fills it as a square */
  className?: string;
  /** Called once the video's Cover has loaded, not for the thumbnail */
  onCover?: (videoId: string) => void;
};

/**
 * The square Cover (glossary): the thumbnail, cropped to its centre, until the record's artwork
 * loads over it; when there is none, the thumbnail stays.
 */
export const Cover = ({ videoId, sizes, className, onCover }: Props) => {
  const [loaded, setLoaded] = useState<string | null>(null);
  return (
    <span className={className}>
      <span className="relative block aspect-square size-full overflow-hidden bg-muted">
        {/* unoptimized: Next's optimizer would fetch the app without the session cookie */}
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
          className={loaded === videoId ? "object-cover" : "object-cover opacity-0"}
          onLoad={() => {
            setLoaded(videoId);
            onCover?.(videoId);
          }}
        />
      </span>
    </span>
  );
};
