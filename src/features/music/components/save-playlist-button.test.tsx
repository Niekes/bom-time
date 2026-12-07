// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { SavePlaylistButton } from "@/features/music/components/save-playlist-button";
import { IntlWrapper } from "@/features/music/utils/test-intl";
import { AppToast, stubDialog } from "@/features/music/utils/test-overlays";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);
stubDialog();
// Says yes in the question that opened
const confirm = async (name: string) => {
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name }));
};

const ID = "PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17";
const PLAYLIST = { playlistId: ID, title: "KPop 2026", author: "Top Charts" };
const answer = (body: unknown) => Promise.resolve(Response.json(body));
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <IntlWrapper>
      {children}
      <AppToast />
    </IntlWrapper>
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
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Playlist gespeichert");
    });
  });

  it("says so when the playlist cannot be saved", async () => {
    fetchMock
      .mockReturnValueOnce(answer([]))
      .mockReturnValueOnce(Promise.resolve(new Response(null, { status: 500 })));

    render(<SavePlaylistButton playlist={PLAYLIST} />, { wrapper });
    await clickOnceLoaded("Playlist speichern");

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Das hat nicht geklappt. Bitte versuche es noch einmal.",
      );
    });
  });

  it("removes a saved playlist after asking", async () => {
    fetchMock
      .mockReturnValueOnce(answer([PLAYLIST]))
      .mockReturnValueOnce(answer({ ok: true }))
      .mockReturnValueOnce(answer([]));

    render(<SavePlaylistButton playlist={PLAYLIST} />, { wrapper });
    await clickOnceLoaded("Gespeichert");
    await confirm("Entfernen");

    expect(await screen.findByRole("button", { name: "Playlist speichern" })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(`/api/music/playlists/${ID}`, { method: "DELETE" });
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Playlist entfernt");
    });
  });
});
