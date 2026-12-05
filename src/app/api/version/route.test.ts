import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { GET } from "@/app/api/version/route";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/version", () => {
  it("tells anyone, signed in or not, which build the server runs", async () => {
    vi.stubEnv("NEXT_DEPLOYMENT_ID", "build-42");

    expect(await GET().json()).toEqual({ id: "build-42" });
  });
});
