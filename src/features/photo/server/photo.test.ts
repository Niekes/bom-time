import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mockFetch = vi.fn<typeof fetch>();

const ALBUM = "df2c7386-a5c8-41a1-8b5b-512fbf18949a";

// The module as it reads Immich's address and keys from the environment; undefined unsets one
const load = async (vars: Record<string, string | undefined> = {}) => {
  const all = {
    IMMICH_URL: "https://immich.test",
    IMMICH_API_KEYS: "his-key, her-key",
    IMMICH_ALBUM_ID: ALBUM,
    ...vars,
  };
  for (const [name, value] of Object.entries(all)) vi.stubEnv(name, value);
  vi.resetModules();
  return import("./photo");
};

let photo: Awaited<ReturnType<typeof load>>;

const DAY = "2026-12-11";

type Asked = { path: string; key: string | null; body: unknown };
const asked = (): Asked[] =>
  mockFetch.mock.calls.map(([url, init]) => ({
    path: new URL(url as string).pathname + new URL(url as string).search,
    key: new Headers(init?.headers).get("x-api-key"),
    body: typeof init?.body === "string" ? (JSON.parse(init.body) as unknown) : undefined,
  }));

const page = (ids: string[], nextCursor: string | null = null) =>
  Response.json({ assets: { items: ids.map((id) => ({ id })), nextCursor } });

const asset = (exifInfo: object = {}) =>
  Response.json({ localDateTime: "2019-03-12T18:30:00.000Z", exifInfo });

// An Immich whose Photo Album holds these photos for each key, in this order; a key missing from it is refused
const immichWith = (album: Record<string, string[]>) =>
  mockFetch.mockImplementation((url, init) => {
    const key = new Headers(init?.headers).get("x-api-key") ?? "";
    const ids = album[key];
    if (!ids) return Promise.resolve(new Response(null, { status: 401 }));
    const { pathname } = new URL(url as string);
    return Promise.resolve(
      pathname === "/api/search/metadata" ? page(ids) : asset({ city: pathname.slice(12) }),
    );
  });

const placeOn = async (day?: string) => {
  const result = await photo.getPhotoOfTheDay(day);
  return result.ok ? result.photo.place : null;
};

// Lets the search behind the last visit end; the mocked Immich answers at once
const searchEnds = () => new Promise((resolve) => setTimeout(resolve));

// A change in Immich shows on the visit after the one whose search found it
const placeOnNextVisit = async (day: string) => {
  await searchEnds();
  await placeOn(day);
  await searchEnds();
  return placeOn(day);
};

const days = Array.from({ length: 20 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);

beforeEach(async () => {
  vi.stubGlobal("fetch", mockFetch);
  vi.spyOn(console, "error").mockImplementation(() => {});
  photo = await load();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.useRealTimers();
  mockFetch.mockReset();
});

describe("getPhotoOfTheDay", () => {
  it("asks each key for the Photo Album's photos, archived too, then for the pick's place and date", async () => {
    mockFetch
      .mockResolvedValueOnce(page(["a1"]))
      .mockResolvedValueOnce(page([]))
      .mockResolvedValueOnce(asset({ city: "Lisbon", country: "Portugal" }));

    expect(await photo.getPhotoOfTheDay(DAY)).toEqual({
      ok: true,
      photo: { id: "a1", place: "Lisbon, Portugal", takenAt: "2019-03-12T18:30:00.000Z" },
    });
    const filter = {
      albumIds: { any: [ALBUM] },
      type: { eq: "IMAGE" },
      visibility: { in: ["timeline", "archive"] },
      trashedAt: { eq: null },
    };
    expect(asked()).toEqual([
      { path: "/api/search/metadata", key: "his-key", body: { filter, size: 1000 } },
      { path: "/api/search/metadata", key: "her-key", body: { filter, size: 1000 } },
      { path: "/api/assets/a1", key: "his-key", body: undefined },
    ]);
  });
});

describe("getPhotoOfTheDay: the day", () => {
  it("is today's in Lisbon unless told the day", async () => {
    // Already the 8th in Lisbon, still the 7th by UTC
    vi.useFakeTimers({ now: new Date("2026-07-07T23:30:00Z"), toFake: ["Date"] });
    immichWith({ "his-key": days, "her-key": [] });
    const lisbon = await placeOn("2026-07-08");

    expect(await placeOn("2026-07-07")).not.toBe(lisbon);
    expect(await placeOn()).toBe(lisbon);
  });
});

describe("getPhotoOfTheDay: the pick", () => {
  it("is the same photo all day for both, whatever order Immich lists them in", async () => {
    immichWith({ "his-key": ["a1", "a2", "a3"], "her-key": ["b1", "b2"] });
    const first = await placeOn(DAY);

    immichWith({ "his-key": ["b2", "a3", "a1"], "her-key": ["b1", "a2"] });

    expect(await placeOnNextVisit(DAY)).toBe(first);
  });

  it("draws from every photo both keys see, a new one on other days", async () => {
    immichWith({ "his-key": ["a1", "a2", "a3"], "her-key": ["b1", "b2", "b3"] });

    const picks = new Set<string | null>();
    for (const day of days) picks.add(await placeOn(day));

    expect(picks.size).toBeGreaterThan(2);
    expect([...picks].some((id) => id?.startsWith("a"))).toBe(true);
    expect([...picks].some((id) => id?.startsWith("b"))).toBe(true);
  });

  it("gives way only when the day's own photo leaves the Photo Album, on the next visit", async () => {
    const all = ["a1", "a2", "a3", "a4"];
    immichWith({ "his-key": all, "her-key": [] });
    const picked = String(await placeOn(DAY));
    const other = all.find((id) => id !== picked) ?? "";

    immichWith({ "his-key": all.filter((id) => id !== other), "her-key": [] });
    expect(await placeOnNextVisit(DAY)).toBe(picked);

    immichWith({ "his-key": all.filter((id) => id !== picked), "her-key": [] });
    expect(await placeOn(DAY)).toBe(picked);
    expect(await placeOnNextVisit(DAY)).not.toBe(picked);
  });

  it("asks for a photo both keys see with the key that listed it first", async () => {
    immichWith({ "his-key": ["shared"], "her-key": ["shared"] });

    expect(await placeOn(DAY)).toBe("shared");
    expect(asked().at(-1)).toMatchObject({ path: "/api/assets/shared", key: "his-key" });
  });

  it("reads every page of the Photo Album", async () => {
    photo = await load({ IMMICH_API_KEYS: "his-key" });
    mockFetch
      .mockResolvedValueOnce(page(["a1"], "next"))
      .mockResolvedValueOnce(page([]))
      .mockResolvedValueOnce(asset());

    expect((await photo.getPhotoOfTheDay(DAY)).ok).toBe(true);
    expect(asked()[1]).toMatchObject({ key: "his-key", body: { cursor: "next" } });
  });
});

describe("getPhotoOfTheDay: when something is missing", () => {
  it("asks no one while Immich's address is not set", async () => {
    photo = await load({ IMMICH_URL: undefined });

    expect(await photo.getPhotoOfTheDay(DAY)).toEqual({ ok: false });
    expect(await photo.getPhotoImage("a1")).toBeNull();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("has no photo when Immich does not answer or holds no photo in the Photo Album", async () => {
    for (const answer of [
      () => Promise.reject(new TypeError("fetch failed")),
      () => Promise.resolve(new Response("<html>")),
      () => Promise.resolve(page([])),
    ]) {
      mockFetch.mockReset().mockImplementation(answer);
      expect(await photo.getPhotoOfTheDay(DAY)).toEqual({ ok: false });
    }
  });

  it("has no photo when the pick's own details do not load", async () => {
    mockFetch
      .mockResolvedValueOnce(page(["a1"]))
      .mockResolvedValueOnce(page([]))
      .mockResolvedValueOnce(new Response(null, { status: 500 }));

    expect(await photo.getPhotoOfTheDay(DAY)).toEqual({ ok: false });
  });

  it("names only what Immich knows of the place and the date", async () => {
    for (const [details, place, takenAt] of [
      [{ exifInfo: { city: null, country: "Brazil" } }, "Brazil", null],
      [
        { localDateTime: "2020-01-01T00:00:00.000Z", exifInfo: null },
        null,
        "2020-01-01T00:00:00.000Z",
      ],
    ] as const) {
      photo = await load();
      mockFetch
        .mockReset()
        .mockResolvedValueOnce(page(["a1"]))
        .mockResolvedValueOnce(page([]))
        .mockResolvedValueOnce(Response.json(details));
      expect(await photo.getPhotoOfTheDay(DAY)).toEqual({
        ok: true,
        photo: { id: "a1", place, takenAt },
      });
    }
  });
});

describe("getPhotoOfTheDay: when a key or Immich fails", () => {
  it("takes the other key's photos when one key is refused, and logs the refusal", async () => {
    immichWith({ "her-key": ["b1"] });

    expect(await placeOn(DAY)).toBe("b1");
    expect(console.error).toHaveBeenCalledWith("Immich album failed", 401);
  });

  it("keeps the day's photo when Immich stops answering later that day", async () => {
    immichWith({ "his-key": ["a1"], "her-key": [] });
    const before = await photo.getPhotoOfTheDay(DAY);

    mockFetch.mockReset().mockRejectedValue(new TypeError("fetch failed"));

    // The phone already has its picture, so the caption still has something to stand on
    expect(await photo.getPhotoOfTheDay(DAY)).toEqual(before);
    expect(await photo.getPhotoOfTheDay("2026-12-12")).toEqual({ ok: false });
  });
});

describe("getPhotoImage", () => {
  it("streams a Photo Album photo in Immich's preview size, with the key that sees it", async () => {
    mockFetch
      .mockResolvedValueOnce(page([]))
      .mockResolvedValueOnce(page(["b1"]))
      .mockResolvedValueOnce(
        new Response("jpeg bytes", { headers: { "content-type": "image/jpeg", "x-other": "1" } }),
      );

    const res = await photo.getPhotoImage("b1");

    expect(asked().at(-1)).toMatchObject({
      path: "/api/assets/b1/thumbnail?size=preview",
      key: "her-key",
    });
    expect(res?.headers.get("content-type")).toBe("image/jpeg");
    // A photo's preview does not change, so the phone keeps it for the day
    expect(res?.headers.get("cache-control")).toBe("private, max-age=86400");
    expect(res?.headers.get("x-other")).toBeNull();
    expect(await res?.text()).toBe("jpeg bytes");
  });

  it("calls a picture Immich sends without a type a JPEG, as its previews are", async () => {
    photo = await load({ IMMICH_API_KEYS: "his-key" });
    mockFetch
      .mockResolvedValueOnce(page(["a1"]))
      .mockResolvedValueOnce(new Response(new Uint8Array([1])));

    expect((await photo.getPhotoImage("a1"))?.headers.get("content-type")).toBe("image/jpeg");
  });

  it("sends no photo outside the Photo Album, and none Immich does not send", async () => {
    immichWith({ "his-key": ["a1"], "her-key": [] });
    expect(await photo.getPhotoImage("x9")).toBeNull();
    expect(asked().map(({ path }) => path)).not.toContain("/api/assets/x9/thumbnail?size=preview");

    // The photos already found are enough: the picture is all it asks Immich for
    mockFetch.mockReset().mockResolvedValueOnce(new Response(null, { status: 404 }));
    expect(await photo.getPhotoImage("a1")).toBeNull();
  });
});

describe("getPhotoOfTheDay: the photos it keeps", () => {
  // From now on Immich never ends a search of the Photo Album, but still sends a photo's details
  const searchesHang = () => {
    const answer = mockFetch.getMockImplementation();
    mockFetch.mockImplementation((url, init) =>
      new URL(url as string).pathname === "/api/search/metadata"
        ? new Promise<Response>(() => {})
        : (answer?.(url, init) ?? Promise.reject(new TypeError("fetch failed"))),
    );
  };
  const searches = () => asked().filter(({ path }) => path === "/api/search/metadata").length;

  it("shows the day's photo at once and searches Immich again behind it, once at a time", async () => {
    immichWith({ "his-key": days, "her-key": [] });
    const first = await photo.getPhotoOfTheDay(DAY);
    searchesHang();

    expect(await photo.getPhotoOfTheDay(DAY)).toEqual(first);
    expect(await photo.getPhotoOfTheDay(DAY)).toEqual(first);
    // Two searches for the first visit, one per key, then the two of the one search behind them
    expect(searches()).toBe(4);
  });

  it("keeps a key's last photos while Immich does not answer for it", async () => {
    immichWith({ "his-key": days, "her-key": ["b1"] });
    const first = await placeOn(DAY);

    immichWith({ "her-key": ["b1"] });

    expect(await placeOnNextVisit(DAY)).toBe(first);
  });

  it("picks the new day's photo from the photos it has at midnight", async () => {
    immichWith({ "his-key": days, "her-key": [] });
    const today = await placeOn(DAY);
    searchesHang();

    const tomorrow = await placeOn("2026-12-12");

    expect(tomorrow).not.toBeNull();
    expect(tomorrow).not.toBe(today);
  });
});

describe("photoConfigured", () => {
  it("needs Immich's address, at least one key and the Photo Album", async () => {
    expect(photo.photoConfigured()).toBe(true);

    for (const vars of [
      { IMMICH_API_KEYS: " , " },
      { IMMICH_API_KEYS: undefined },
      { IMMICH_URL: undefined },
      { IMMICH_URL: "" },
      { IMMICH_ALBUM_ID: undefined },
      { IMMICH_ALBUM_ID: "" },
    ]) {
      expect((await load(vars)).photoConfigured()).toBe(false);
    }
  });
});
