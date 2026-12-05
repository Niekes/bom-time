import Link from "next/link";

import { ROUTES } from "@/const/routes";
import { splitLinks, youtubeVideoId } from "@/features/music/utils/links";

/** A video's description as plain text with clickable links; YouTube video links open in Music. */
export const VideoDescription = ({ text }: { text: string }) => (
  <p className="text-sm wrap-break-word whitespace-pre-line">
    {splitLinks(text).map((part, i) => {
      if (!part.href) return part.text;
      const id = youtubeVideoId(part.href);
      return id ? (
        <Link key={i} href={`${ROUTES.musicWatch}/${id}`} className="underline">
          {part.text}
        </Link>
      ) : (
        <a key={i} href={part.href} target="_blank" rel="noopener noreferrer" className="underline">
          {part.text}
        </a>
      );
    })}
  </p>
);
