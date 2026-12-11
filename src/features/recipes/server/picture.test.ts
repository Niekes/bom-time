import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const assetMock = vi.hoisted(() => vi.fn<(slug: string) => Promise<string | null>>());
const fetchMock = vi.hoisted(() => vi.fn<(url: string, init: unknown) => Promise<Response>>());

vi.mock("@/features/recipes/server/recipes", () => ({ pictureAssetOf: assetMock }));
const proxyMock = vi.hoisted(() => vi.fn<(uri: string) => void>());
vi.mock("undici", () => ({
  fetch: fetchMock,
  ProxyAgent: proxyMock,
  Agent: vi.fn<() => void>(),
}));

// Immich's settings are read once, when the module loads
const load = async (env: Record<string, string>) => {
  vi.stubEnv("IMMICH_URL", "https://immich.test");
  vi.stubEnv("IMMICH_API_KEY", "key");
  vi.stubEnv("IMMICH_PROXY", "");
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  vi.resetModules();
  return (await import("./picture")).recipePicture;
};
let recipePicture = await load({});

const ASSET = "0d4a5b7e-1f2c-4c3d-9e8f-7a6b5c4d3e2f";

beforeEach(() => {
  assetMock.mockResolvedValue(ASSET);
  fetchMock.mockReset();
});

describe("recipePicture", () => {
  it("fetches the Recipe Picture's thumbnail from Immich with the key", async () => {
    fetchMock.mockResolvedValue(
      new Response("jpeg", { headers: { "content-type": "image/jpeg" } }),
    );

    const picture = await recipePicture("granola", "preview");

    expect(picture?.type).toBe("image/jpeg");
    expect(await new Response(picture?.body).text()).toBe("jpeg");
    const [url, init] = fetchMock.mock.calls[0] as [string, { headers: Record<string, string> }];
    expect(url).toBe(`https://immich.test/api/assets/${ASSET}/thumbnail?size=preview`);
    expect(init.headers["x-api-key"]).toBe("key");
  });

  it("has none for a Recipe without a picture, without asking Immich", async () => {
    assetMock.mockResolvedValue(null);

    expect(await recipePicture("granola", "thumbnail")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("has none when Immich fails, is unreachable or answers with something not an image", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response("", { status: 404 }))
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(new Response("<html>", { headers: { "content-type": "text/html" } }));

    expect(await recipePicture("granola", "thumbnail")).toBeNull();
    expect(await recipePicture("granola", "thumbnail")).toBeNull();
    expect(await recipePicture("granola", "thumbnail")).toBeNull();
  });

  it("has none while Immich is not configured, without asking it", async () => {
    const unconfigured = await load({ IMMICH_API_KEY: "" });

    expect(await unconfigured("granola", "thumbnail")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("goes through IMMICH_PROXY when one is set, into the tailnet", async () => {
    recipePicture = await load({ IMMICH_PROXY: "http://home-exit:1055" });
    fetchMock.mockResolvedValue(new Response("", { headers: { "content-type": "image/webp" } }));

    expect((await recipePicture("granola", "thumbnail"))?.type).toBe("image/webp");
    expect(proxyMock).toHaveBeenCalledWith("http://home-exit:1055");
    const [, init] = fetchMock.mock.calls[0] as [string, { dispatcher: unknown }];
    expect(init.dispatcher).toBe(proxyMock.mock.instances[0]);
  });
});
