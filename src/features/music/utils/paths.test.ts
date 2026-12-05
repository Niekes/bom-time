import { describe, expect, it } from "vite-plus/test";

import { watchPath, watchTarget } from "@/features/music/utils/paths";

const at = (path: string) => new URL(path, "http://localhost");

describe("watchTarget", () => {
  it("reads the video and list back from a watch page link", () => {
    expect(watchTarget(at(watchPath("dQw4w9WgXcQ", "WL")))).toEqual({
      videoId: "dQw4w9WgXcQ",
      list: "WL",
    });
    expect(watchTarget(at(watchPath("dQw4w9WgXcQ")))).toEqual({
      videoId: "dQw4w9WgXcQ",
      list: null,
    });
  });

  it("is null for any other page", () => {
    expect(watchTarget(at("/music/channel/UCuAXFkgsw1L7xaCfnd5JJOw"))).toBeNull();
    expect(watchTarget(at("/music/watch/short"))).toBeNull();
  });
});
