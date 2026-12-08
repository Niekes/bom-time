import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { fetchWholePlaylist } from "@/features/music/api/saved-entries";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

afterEach(() => {
  vi.clearAllMocks();
});

describe("fetchWholePlaylist", () => {
  it("reads the playlist and the videos it lists, and fails when the server cannot", async () => {
    const whole = { ok: true, playlist: { videos: [] }, listed: ["a"] };
    fetchMock.mockResolvedValueOnce(Response.json(whole));
    expect(await fetchWholePlaylist("/api/music/playlists/PL1")).toEqual(whole);

    fetchMock.mockResolvedValueOnce(Response.json({ error: "Not found" }, { status: 404 }));
    await expect(fetchWholePlaylist("/api/music/playlists/PL1")).rejects.toThrow("Not found");
  });
});
