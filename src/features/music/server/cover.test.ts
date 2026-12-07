import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import type { Song } from "@/features/music/server/playing";

// Its own small db stub, not test-db.ts's createDbMock: that file is at fallow's fan-in limit.
// The stored Covers each lookup reads, oldest first, and the rows it writes
const { stored, saved, songMock } = vi.hoisted(() => ({
  stored: [] as unknown[][],
  saved: [] as unknown[],
  songMock: vi.fn<(videoId: string) => Promise<Song | null>>(),
}));

vi.mock("@/lib/db/drizzle", () => ({
  db: {
    select: () => ({ from: () => ({ where: () => Promise.resolve(stored.shift() ?? []) }) }),
    insert: () => ({
      values: (row: unknown) => {
        saved.push(row);
        return { onConflictDoUpdate: () => Promise.resolve() };
      },
    }),
  },
}));
vi.mock("@/features/music/server/playing", () => ({ getSong: songMock }));

const mockFetch = vi.fn<typeof fetch>();

const { coverImage, findCover, getCover, normalize, sameSong } = await import("./cover");

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const song = { song: "Águas de Março", artist: "Elis Regina & Tom Jobim", album: "Elis & Tom" };
const artwork = (album: string) =>
  `https://is1-ssl.mzstatic.com/image/thumb/${album}/100x100bb.jpg`;
const itunes = (...results: object[]) => json({ results });
const RG = "0b4c9a7e-5d3e-4f8a-9c2b-1a2b3c4d5e6f";
const musicbrainz = () =>
  json({
    recordings: [
      {
        title: "Águas de Março",
        "artist-credit": [{ name: "Elis Regina", joinphrase: " & " }, { name: "Tom Jobim" }],
        releases: [{ title: "Elis & Tom", "release-group": { id: RG } }],
      },
    ],
  });
const asked = (call: number) => mockFetch.mock.calls[call]?.[0] as string;

beforeEach(() => {
  vi.stubGlobal("fetch", mockFetch);
  mockFetch.mockReset();
  songMock.mockReset();
  stored.length = 0;
  saved.length = 0;
});

describe("normalize and sameSong", () => {
  it("ignores case, accents, brackets and featured artists", () => {
    expect(normalize("Águas De Março (Remastered 2011) [Live] feat. X")).toBe("aguas de marco");
    expect(sameSong(song, "Elis Regina & Tom Jobim", "Aguas de Marco - ")).toBe(true);
  });

  it("accepts the same first artist, but not another song", () => {
    expect(sameSong(song, "Elis Regina", "Águas de Março")).toBe(true);
    expect(sameSong(song, "Elis Regina", "Como Nossos Pais")).toBe(false);
    expect(sameSong(song, "Tom Jobim", "Águas de Março")).toBe(false);
  });
});

describe("findCover", () => {
  it("takes iTunes' artwork at 600 px, preferring the song's album", async () => {
    songMock.mockResolvedValue(song);
    mockFetch.mockResolvedValueOnce(
      itunes(
        {
          artistName: "Elis Regina & Tom Jobim",
          trackName: "Águas de Março",
          collectionName: "Best Of",
          artworkUrl100: artwork("best"),
        },
        {
          artistName: "Elis Regina & Tom Jobim",
          trackName: "Águas de Março",
          collectionName: "Elis & Tom",
          artworkUrl100: artwork("elis"),
        },
      ),
    );

    expect(await findCover("dQw4w9WgXcQ")).toBe(
      "https://is1-ssl.mzstatic.com/image/thumb/elis/600x600bb.jpg",
    );
    expect(new URL(asked(0)).searchParams.get("term")).toBe(
      "Elis Regina & Tom Jobim Águas de Março",
    );
  });

  it("goes to MusicBrainz when iTunes has no match, and checks the art is there", async () => {
    songMock.mockResolvedValue(song);
    mockFetch
      .mockResolvedValueOnce(
        itunes({ artistName: "Someone", trackName: "Águas de Março", artworkUrl100: artwork("x") }),
      )
      .mockResolvedValueOnce(musicbrainz())
      .mockResolvedValueOnce(new Response(null, { status: 200 }));

    expect(await findCover("dQw4w9WgXcQ")).toBe(
      `https://coverartarchive.org/release-group/${RG}/front-500`,
    );
    expect(mockFetch.mock.calls[1]?.[1]?.headers).toMatchObject({ "user-agent": "BomTime/1.0" });
    expect(mockFetch.mock.calls[2]?.[1]?.method).toBe("HEAD");
  });

  it("ignores artwork that is not on Apple's image host", async () => {
    songMock.mockResolvedValue(song);
    mockFetch
      .mockResolvedValueOnce(
        itunes({
          artistName: song.artist,
          trackName: song.song,
          artworkUrl100: "https://evil.example/100x100bb.jpg",
        }),
      )
      .mockResolvedValueOnce(json({ recordings: [] }));

    expect(await findCover("dQw4w9WgXcQ")).toBeNull();
  });
});

describe("findCover: no Cover", () => {
  it("finds none when neither source knows the song", async () => {
    songMock.mockResolvedValue(song);
    mockFetch.mockResolvedValueOnce(itunes()).mockResolvedValueOnce(json({ recordings: [] }));

    expect(await findCover("dQw4w9WgXcQ")).toBeNull();
  });

  it("counts a blocked or unreachable source as down, not as no Cover", async () => {
    songMock.mockResolvedValue(song);
    mockFetch.mockResolvedValueOnce(new Response(null, { status: 403 }));
    await expect(findCover("dQw4w9WgXcQ")).rejects.toThrow("is down");

    mockFetch
      .mockResolvedValueOnce(itunes())
      .mockResolvedValueOnce(musicbrainz())
      .mockRejectedValueOnce(new Error("offline"));
    await expect(findCover("dQw4w9WgXcQ")).rejects.toThrow("is down");
  });

  it("finds none when the Cover Art Archive has no art for the record", async () => {
    songMock.mockResolvedValue(song);
    mockFetch
      .mockResolvedValueOnce(itunes())
      .mockResolvedValueOnce(musicbrainz())
      .mockResolvedValueOnce(new Response(null, { status: 404 }));

    expect(await findCover("dQw4w9WgXcQ")).toBeNull();
  });

  it("asks no one for a video that plays no one song", async () => {
    songMock.mockResolvedValue(null);

    expect(await findCover("dQw4w9WgXcQ")).toBeNull();
    expect(mockFetch).not.toHaveBeenCalled();
  });
});

describe("getCover", () => {
  it("answers from what is stored", async () => {
    stored.push([{ url: "https://a/600x600bb.jpg", updatedAt: new Date(0) }]);

    expect(await getCover("dQw4w9WgXcQ")).toBe("https://a/600x600bb.jpg");
    expect(songMock).not.toHaveBeenCalled();
  });

  it("asks again for a miss only after 30 days", async () => {
    const now = new Date("2026-12-07T00:00:00Z");
    stored.push([{ url: null, updatedAt: new Date("2026-11-20T00:00:00Z") }]);
    expect(await getCover("dQw4w9WgXcQ", now)).toBeNull();
    expect(songMock).not.toHaveBeenCalled();

    stored.push([{ url: null, updatedAt: new Date("2026-11-01T00:00:00Z") }], []);
    songMock.mockResolvedValue(null);
    expect(await getCover("dQw4w9WgXcQ", now)).toBeNull();
    expect(saved).toEqual([{ videoId: "dQw4w9WgXcQ", url: null }]);
  });

  it("stores nothing while a source is down", async () => {
    stored.push([]);
    songMock.mockResolvedValue(song);
    mockFetch.mockResolvedValue(new Response(null, { status: 503 }));

    expect(await getCover("dQw4w9WgXcQ")).toBeNull();
    expect(saved).toEqual([]);
  });

  it("stores nothing when a source cannot be reached or answers garbage", async () => {
    songMock.mockResolvedValue(song);
    stored.push([]);
    mockFetch.mockRejectedValueOnce(new Error("offline"));
    expect(await getCover("dQw4w9WgXcQ")).toBeNull();
    stored.push([]);
    mockFetch.mockResolvedValueOnce(new Response("<html>"));
    expect(await getCover("dQw4w9WgXcQ")).toBeNull();
    stored.push([]);
    songMock.mockRejectedValue(new Error("Invidious is down"));
    expect(await getCover("dQw4w9WgXcQ")).toBeNull();

    expect(saved).toEqual([]);
  });

  it("runs one lookup for two requests at once", async () => {
    songMock.mockResolvedValue(null);

    await Promise.all([getCover("dQw4w9WgXcQ"), getCover("dQw4w9WgXcQ")]);

    expect(songMock).toHaveBeenCalledTimes(1);
  });
});

describe("coverImage", () => {
  it("passes the image through, kept a year", async () => {
    stored.push([{ url: "https://a/600x600bb.jpg", updatedAt: new Date() }]);
    mockFetch.mockResolvedValueOnce(
      new Response("jpg", { headers: { "content-type": "image/jpeg" } }),
    );

    const res = await coverImage("dQw4w9WgXcQ");

    expect(await res.text()).toBe("jpg");
    expect(res.headers.get("cache-control")).toBe("private, max-age=31536000, immutable");
  });

  it("answers 404 when the image cannot be fetched", async () => {
    stored.push([{ url: "https://a/600x600bb.jpg", updatedAt: new Date() }]);
    mockFetch.mockRejectedValueOnce(new Error("offline"));

    expect((await coverImage("dQw4w9WgXcQ")).status).toBe(404);
  });

  it("answers 404 for a video without a Cover", async () => {
    stored.push([{ url: null, updatedAt: new Date() }]);

    expect((await coverImage("dQw4w9WgXcQ")).status).toBe(404);
  });
});
