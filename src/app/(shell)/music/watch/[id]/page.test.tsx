// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

const { panel } = vi.hoisted(() => ({ panel: vi.fn<(props: unknown) => null>(() => null) }));
vi.mock("@/features/music/components/watch-panel", () => ({ WatchPanel: panel }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const { default: WatchPage } = await import("@/app/(shell)/music/watch/[id]/page");

const page = async (id: string, list?: string | string[]) =>
  render(
    await WatchPage({
      params: Promise.resolve({ id }),
      searchParams: Promise.resolve(list ? { list } : {}),
    }),
  );

describe("WatchPage", () => {
  it("opens the video as Playing, from the list the link names", async () => {
    await page("dQw4w9WgXcQ", "WL");
    await page("dQw4w9WgXcQ");
    // ?list= given twice is no list
    await page("dQw4w9WgXcQ", ["WL", "PL"]);

    expect(panel.mock.calls.map(([props]) => props)).toEqual([
      { videoId: "dQw4w9WgXcQ", list: "WL" },
      { videoId: "dQw4w9WgXcQ", list: null },
      { videoId: "dQw4w9WgXcQ", list: null },
    ]);
  });

  it("is a 404 for an id that cannot be a video", async () => {
    await expect(page("nope")).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
