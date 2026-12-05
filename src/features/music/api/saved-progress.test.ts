import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { fetchPlaying } from "@/features/music/api/saved-progress";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchPlaying", () => {
  it("asks for the video, with its list when there is one", async () => {
    const fetch = vi.fn<(url: string) => Promise<Response>>(() =>
      Promise.resolve(Response.json({ ok: false })),
    );
    vi.stubGlobal("fetch", fetch);

    await fetchPlaying("dQw4w9WgXcQ", "WL");
    await fetchPlaying("dQw4w9WgXcQ", null);

    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      "/api/music/playing/dQw4w9WgXcQ?list=WL",
      "/api/music/playing/dQw4w9WgXcQ",
    ]);
  });
});
