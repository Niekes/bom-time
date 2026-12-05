import { describe, expect, it } from "vite-plus/test";

import { splitLinks, youtubeVideoId } from "@/features/music/utils/links";

describe("youtubeVideoId", () => {
  it.each([
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://youtube.com/watch?v=dQw4w9WgXcQ&t=42s",
    "https://m.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=RD",
    "https://youtu.be/dQw4w9WgXcQ?si=abc",
    "https://www.youtube.com/shorts/dQw4w9WgXcQ",
    "https://www.youtube.com/live/dQw4w9WgXcQ",
    "https://www.youtube.com/embed/dQw4w9WgXcQ",
    "http://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
  ])("reads the video id from %s", (url) => {
    expect(youtubeVideoId(url)).toBe("dQw4w9WgXcQ");
  });

  it.each([
    "https://www.youtube.com/@RickAstleyYT",
    "https://www.youtube.com/watch?v=short",
    "https://youtu.be/",
    "https://evil.example/watch?v=dQw4w9WgXcQ",
    "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
    "not a url",
  ])("finds no video in %s", (url) => {
    expect(youtubeVideoId(url)).toBeNull();
  });
});

describe("splitLinks", () => {
  it("splits text into plain parts and links, keeping trailing punctuation out", () => {
    expect(
      splitLinks("Buy it: https://shop.example/x. Video https://youtu.be/dQw4w9WgXcQ!\nBye"),
    ).toEqual([
      { text: "Buy it: " },
      { text: "https://shop.example/x", href: "https://shop.example/x" },
      { text: ". Video " },
      { text: "https://youtu.be/dQw4w9WgXcQ", href: "https://youtu.be/dQw4w9WgXcQ" },
      { text: "!\nBye" },
    ]);
  });

  it("handles a link at the very start", () => {
    expect(splitLinks("https://a.example/x y")).toEqual([
      { text: "https://a.example/x", href: "https://a.example/x" },
      { text: " y" },
    ]);
  });

  it("returns text without links as one part", () => {
    expect(splitLinks("no links")).toEqual([{ text: "no links" }]);
    expect(splitLinks("")).toEqual([]);
  });
});
