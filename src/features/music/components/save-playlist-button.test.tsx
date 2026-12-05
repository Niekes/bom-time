// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { SavePlaylistButton } from "@/features/music/components/save-playlist-button";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const ID = "PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17";
const PLAYLIST = { playlistId: ID, title: "KPop 2026", author: "Top Charts" };
const answer = (body: unknown) => Promise.resolve(Response.json(body));
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <IntlWrapper>{children}</IntlWrapper>
  </QueryClientProvider>
);
const clickOnceLoaded = async (name: string) => {
  const button = await screen.findByRole<HTMLButtonElement>("button", { name });
  await waitFor(() => {
    expect(button.disabled).toBe(false);
  });
  fireEvent.click(button);
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SavePlaylistButton", () => {
  it("saves the playlist with its title and owner, then shows it as saved", async () => {
    fetchMock
      .mockReturnValueOnce(answer([]))
      .mockReturnValueOnce(answer({ ok: true }))
      .mockReturnValueOnce(answer([PLAYLIST]));

    render(<SavePlaylistButton playlist={PLAYLIST} />, { wrapper });
    await clickOnceLoaded("Playlist speichern");

    expect(await screen.findByRole("button", { name: "Gespeichert", pressed: true })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(`/api/music/playlists/${ID}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "KPop 2026", author: "Top Charts" }),
    });
  });

  it("removes a saved playlist", async () => {
    fetchMock
      .mockReturnValueOnce(answer([PLAYLIST]))
      .mockReturnValueOnce(answer({ ok: true }))
      .mockReturnValueOnce(answer([]));

    render(<SavePlaylistButton playlist={PLAYLIST} />, { wrapper });
    await clickOnceLoaded("Gespeichert");

    expect(await screen.findByRole("button", { name: "Playlist speichern" })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(`/api/music/playlists/${ID}`, { method: "DELETE" });
  });
});
