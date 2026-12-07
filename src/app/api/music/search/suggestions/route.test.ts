import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser } = vi.hoisted(() => ({ mockGetUser: vi.fn<() => Promise<unknown>>() }));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);
// Set before the route loads, so the real env module reads it
vi.stubEnv("INVIDIOUS_URL", "http://invidious:3000");

const { GET } = await import("@/app/api/music/search/suggestions/route");

const suggest = (query: string) =>
  GET(new Request(`http://localhost/api/music/search/suggestions?${query}`), {});
const suggestions = async (query: string) =>
  ((await (await suggest(query)).json()) as { suggestions: string[] }).suggestions;

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1", locale: "de" });
});

describe("GET /api/music/search/suggestions", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await suggest("q=fado")).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a query shorter than two letters or longer than a search", async () => {
    for (const query of ["q=", "q=%20f%20", `q=${"a".repeat(201)}`]) {
      expect((await suggest(query)).status).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks YouTube in the region of the user's language", async () => {
    fetchMock.mockResolvedValue(Response.json({ query: "fado", suggestions: ["fado amália"] }));

    expect(await suggestions("q=fado")).toEqual(["fado amália"]);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "http://invidious:3000/api/v1/search/suggestions?q=fado&region=DE",
    );

    mockGetUser.mockResolvedValue({ id: "u2", locale: "pt-BR" });
    await suggest("q=forr%C3%B3");
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      "http://invidious:3000/api/v1/search/suggestions?q=forr%C3%B3&region=BR",
    );
  });

  it("answers no suggestions for a pasted YouTube link, which opens directly", async () => {
    for (const link of [
      "https://youtu.be/VGgIlLfVEmQ",
      "https://www.youtube.com/playlist?list=PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17",
    ]) {
      expect(await suggestions(`q=${encodeURIComponent(link)}`)).toEqual([]);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("answers no suggestions when Invidious fails, cannot be reached or answers nonsense", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));
    expect(await suggestions("q=fado")).toEqual([]);

    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect(await suggestions("q=fado")).toEqual([]);

    fetchMock.mockResolvedValue(Response.json({ suggestions: [1, 2] }));
    expect(await suggestions("q=fado")).toEqual([]);
  });
});
