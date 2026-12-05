/** A YouTube video id: 11 letters, digits, "-" or "_". */
export const VIDEO_ID = "[\\w-]{11}";
export const VIDEO_ID_ONLY = new RegExp(`^${VIDEO_ID}$`);
const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "www.youtube-nocookie.com",
]);
const PATH_ID = /^\/(?:shorts|live|embed)\/([^/]+)/;

const idOf = (url: URL) => {
  if (url.hostname === "youtu.be") return url.pathname.slice(1);
  if (!YOUTUBE_HOSTS.has(url.hostname)) return null;
  return url.pathname === "/watch" ? url.searchParams.get("v") : PATH_ID.exec(url.pathname)?.[1];
};

/** The video id of a YouTube video link, or null for anything else. */
export const youtubeVideoId = (link: string) => {
  const id = URL.canParse(link) ? idOf(new URL(link)) : null;
  return id && VIDEO_ID_ONLY.test(id) ? id : null;
};

// Up to the next space; punctuation that usually ends a sentence is not part of the link
const LINK = /https?:\/\/\S+?(?=[.,;:!?)]*(?:\s|$))/g;

type TextPart = { text: string; href?: string };

/** Splits plain text (a video description) into text and http(s) links. */
export const splitLinks = (text: string): TextPart[] => {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index) });
    parts.push({ text: match[0], href: match[0] });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
};

/** A path on YouTube's image host (yt3.ggpht.com), which Invidious serves under /ggpht. */
export const GGPHT_PATH = "(?:ytc/)?[\\w=-]+";
