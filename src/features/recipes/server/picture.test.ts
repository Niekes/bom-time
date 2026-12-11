import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const assetMock = vi.hoisted(() => vi.fn<(slug: string) => Promise<string | null>>());
const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();

vi.mock("@/features/recipes/server/recipes", () => ({ pictureAssetOf: assetMock }));
vi.stubGlobal("fetch", fetchMock);

// Immich's settings are read when the module loads
const load = async (env: Record<string, string | undefined>) => {
  vi.stubEnv("IMMICH_URL", "https://immich.test");
  vi.stubEnv("IMMICH_API_KEYS", "his-key, her-key");
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  vi.resetModules();
  return (await import("./picture")).recipePicture;
};
const recipePicture = await load({});

const ASSET = "0d4a5b7e-1f2c-4c3d-9e8f-7a6b5c4d3e2f";
const image = (type = "image/jpeg") => new Response("jpeg", { headers: { "content-type": type } });

beforeEach(() => {
  assetMock.mockResolvedValue(ASSET);
  fetchMock.mockReset();
});

describe("recipePicture", () => {
  it("fetches the Recipe Picture in the size asked from Immich with the first key", async () => {
    fetchMock.mockResolvedValue(image());

    const picture = await recipePicture("granola", "preview");

    expect(picture?.type).toBe("image/jpeg");
    expect(await new Response(picture?.body).text()).toBe("jpeg");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe(`https://immich.test/api/assets/${ASSET}/thumbnail?size=preview`);
    expect(init?.headers).toEqual({ "x-api-key": "his-key" });
  });

  it("asks with the other user's key when the photo is in their library", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response("", { status: 404 }))
      .mockResolvedValueOnce(image());

    expect((await recipePicture("granola", "thumbnail"))?.type).toBe("image/jpeg");
    expect(fetchMock.mock.calls[1]?.[1].headers).toEqual({ "x-api-key": "her-key" });
  });

  it("has none for a Recipe without a picture, without asking Immich", async () => {
    assetMock.mockResolvedValue(null);

    expect(await recipePicture("granola", "thumbnail")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("has none when no key gets it: refused, unreachable or not an image", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response("", { status: 401 }))
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(image("text/html"))
      .mockResolvedValueOnce(image("text/html"));

    expect(await recipePicture("granola", "thumbnail")).toBeNull();
    expect(await recipePicture("granola", "thumbnail")).toBeNull();
  });

  it("has none while Immich is not set up, without asking it", async () => {
    expect(await (await load({ IMMICH_API_KEYS: " , " }))("granola", "thumbnail")).toBeNull();
    expect(await (await load({ IMMICH_URL: "" }))("granola", "thumbnail")).toBeNull();
    expect(await (await load({ IMMICH_API_KEYS: undefined }))("granola", "thumbnail")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
