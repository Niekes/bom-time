// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import type { VideoResult } from "@/features/music/server/invidious";
import { IntlWrapper } from "@/features/music/utils/test-intl";
import { germanTranslations } from "@/lib/i18n/test-translations";

const { mockGetVideo, mockGetSkipSegments, mockGetUser, mockNotFound } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(() =>
    Promise.resolve({ id: "u1", skipCategories: ["sponsor"] }),
  ),
  mockGetSkipSegments: vi.fn<(id: string, chosen: readonly string[]) => Promise<never[]>>(() =>
    Promise.resolve([]),
  ),
  mockGetVideo: vi.fn<(id: string) => Promise<VideoResult>>(),
  mockNotFound: vi.fn<() => never>(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));
vi.mock("@/features/music/server/invidious", () => ({ getVideo: mockGetVideo }));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/music/server/sponsorblock", () => ({ getSkipSegments: mockGetSkipSegments }));
vi.mock("next/navigation", () => ({ notFound: mockNotFound }));
vi.mock("next-intl/server", () => ({ getTranslations: germanTranslations }));
vi.mock("@/features/music/components/music-player", () => ({
  MusicPlayer: ({ video }: { video: { videoId: string } }) => <div data-testid={video.videoId} />,
}));

vi.mock("@/features/music/components/watch-later-button", () => ({
  WatchLaterButton: ({ video }: { video: { videoId: string } }) => (
    <div data-testid="watch-later">{video.videoId}</div>
  ),
}));
vi.mock("@/features/music/components/download-buttons", () => ({ DownloadButtons: () => null }));
vi.mock("@/features/music/components/subscribe-button", () => ({
  SubscribeButton: ({ channel }: { channel: { name: string } }) => (
    <div data-testid="subscribe">{channel.name}</div>
  ),
}));

const { default: WatchPage } = await import("@/app/music/watch/[id]/page");

const page = async (id: string) =>
  render(await WatchPage({ params: Promise.resolve({ id }) }), { wrapper: IntlWrapper });

describe("WatchPage", () => {
  it("plays the video under its title, with a link to its channel, date, views and description", async () => {
    mockGetVideo.mockResolvedValue({
      ok: true,
      video: {
        videoId: "dQw4w9WgXcQ",
        title: "Never Gonna Give You Up",
        description: "The official video",
        author: "Rick Astley",
        authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
        authorThumbnail: null,
        lengthSeconds: 212,
        published: 1256342400,
        viewCount: 1843938111,
        captions: [],
      },
    });

    await page("dQw4w9WgXcQ");

    expect(mockGetVideo).toHaveBeenCalledWith("dQw4w9WgXcQ");
    // Only the Skip Segment kinds the user chose in their profile
    expect(mockGetSkipSegments).toHaveBeenCalledWith("dQw4w9WgXcQ", ["sponsor"]);
    expect(screen.getByRole("heading").textContent).toBe("Never Gonna Give You Up");
    expect(screen.getByTestId("dQw4w9WgXcQ")).toBeTruthy();
    const channel = screen.getByRole("link", { name: "Rick Astley" });
    expect(channel.getAttribute("href")).toBe("/music/channel/UCuAXFkgsw1L7xaCfnd5JJOw");
    expect(channel.parentElement?.textContent).toBe(
      "Rick Astley · 24.10.2009 · 1.843.938.111 Aufrufe",
    );
    expect(screen.getByText("The official video")).toBeTruthy();
    expect(screen.getByTestId("subscribe").textContent).toBe("Rick Astley");
    expect(screen.getByTestId("watch-later").textContent).toBe("dQw4w9WgXcQ");
  });

  it("explains a video that cannot be played", async () => {
    mockGetVideo.mockResolvedValue({ ok: false, reason: "unavailable" });
    // Without a session (the proxy sends visitors away first) nothing is skipped
    mockGetUser.mockResolvedValueOnce(null);

    await page("dQw4w9WgXcQ");

    expect(screen.getByRole("alert").textContent).toMatch(/lässt sich nicht abspielen/);
    expect(mockGetSkipSegments).toHaveBeenLastCalledWith("dQw4w9WgXcQ", []);
  });

  it("blames Invidious or YouTube, not the user's connection, when the backend is down", async () => {
    mockGetVideo.mockResolvedValue({ ok: false, reason: "upstream" });

    await page("dQw4w9WgXcQ");

    expect(screen.getByRole("alert").textContent).toMatch(/nicht erreichbar/);
  });

  it("is a 404 for an id that cannot be a video", async () => {
    mockGetVideo.mockResolvedValue({ ok: false, reason: "notFound" });

    await expect(page("nope")).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
