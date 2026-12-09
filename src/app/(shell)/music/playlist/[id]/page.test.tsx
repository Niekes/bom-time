// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/features/music/utils/test-intl";
import { germanTranslations } from "@/lib/i18n/test-translations";

const { mockGetPlaylist, mockNotFound } = vi.hoisted(() => ({
  mockGetPlaylist: vi.fn<(id: string) => Promise<unknown>>(),
  mockNotFound: vi.fn<() => never>(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));
vi.mock("@/features/music/server/playlist", () => ({
  getPlaylist: mockGetPlaylist,
  MAX_PLAYLIST_VIDEOS: 500,
}));
vi.mock("next/navigation", () => ({ notFound: mockNotFound, useRouter: vi.fn<() => object>() }));
vi.mock("next-intl/server", () => ({ getTranslations: germanTranslations }));
vi.mock("@/features/music/components/save-playlist-button", () => ({
  UnsaveGonePlaylistButton: ({ playlistId }: { playlistId: string }) => (
    <div data-testid="unsave">{playlistId}</div>
  ),
}));
vi.mock("@/features/music/components/playlist-panel", () => ({
  PlaylistPanel: ({ cappedAt }: { cappedAt: number | null }) => (
    <div data-testid="panel">{String(cappedAt)}</div>
  ),
}));

const { default: PlaylistPage } = await import("@/app/(shell)/music/playlist/[id]/page");

const ID = "PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17";
const page = async (id: string) =>
  render(await PlaylistPage({ params: Promise.resolve({ id }) }), { wrapper: IntlWrapper });
const playlist = (videoCount: number) => ({
  ok: true,
  playlist: { playlistId: ID, title: "KPop 2026", author: "Top Charts", videoCount, videos: [] },
});

describe("PlaylistPage", () => {
  it("shows the playlist under its title, saying when only its first 500 videos play", async () => {
    mockGetPlaylist.mockResolvedValueOnce(playlist(150));
    await page(ID);

    expect(mockGetPlaylist).toHaveBeenCalledWith(ID);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("KPop 2026");
    expect(screen.getByTestId("panel").textContent).toBe("null");

    mockGetPlaylist.mockResolvedValueOnce(playlist(900));
    await page(ID);
    expect(screen.getAllByTestId("panel")[1]?.textContent).toBe("500");
  });

  it("explains a playlist that cannot be loaded, still letting the user un-save it", async () => {
    mockGetPlaylist.mockResolvedValueOnce({ ok: false });

    await page(ID);

    expect(screen.getByRole("alert").textContent).toMatch(/lässt sich nicht laden/);
    expect(screen.getByTestId("unsave").textContent).toBe(ID);
  });

  it("is a 404 for a mix or an id that cannot be a playlist", async () => {
    await expect(page("RDdQw4w9WgXcQ")).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(page("nope")).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
