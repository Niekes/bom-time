// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import {
  SavePlaylistButton,
  UnsaveGonePlaylistButton,
} from "@/features/music/components/save-playlist-button";
import { IntlWrapper } from "@/features/music/utils/test-intl";
import { AppToast, stubDialog } from "@/features/music/utils/test-overlays";

const kept = vi.hoisted(() => ({
  stopKeeping: vi.fn<(id: string) => Promise<void>>(() => Promise.resolve()),
}));
vi.mock("@/features/music/hooks/kept-lists", () => kept);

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
  fetchMock.mockReset();
});

describe("SavePlaylistButton", () => {
  it("saves the playlist with its title and owner, then shows it as saved", async () => {
    fetchMock
      .mockReturnValueOnce(answer([]))
      .mockReturnValueOnce(answer({ ok: true }))
      .mockReturnValueOnce(answer([PLAYLIST]));

    render(<SavePlaylistButton playlist={PLAYLIST} />, { wrapper });
    await clickOnceLoaded("Playlist speichern");

    const saved = await screen.findByRole("button", { name: "Playlist speichern", pressed: true });
    // The floppy disk fills once saved
    expect(saved.querySelector(".lucide-save")?.getAttribute("fill")).toBe("currentColor");
    expect(kept.stopKeeping).not.toHaveBeenCalled();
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

  it("removes a saved playlist after asking, and stops keeping it on this phone", async () => {
    fetchMock
      .mockReturnValueOnce(answer([PLAYLIST]))
      .mockReturnValueOnce(answer({ ok: true }))
      .mockReturnValueOnce(answer([]));

    render(<SavePlaylistButton playlist={PLAYLIST} />, { wrapper });
    await clickOnceLoaded("Playlist speichern");
    await confirm("Entfernen");

    expect(
      await screen.findByRole("button", { name: "Playlist speichern", pressed: false }),
    ).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(`/api/music/playlists/${ID}`, { method: "DELETE" });
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Playlist entfernt");
    });
    expect(kept.stopKeeping).toHaveBeenCalledWith(ID);
  });
});

describe("SavePlaylistButton: the saved disk", () => {
  it("cuts the label out of a saved disk, which Lucide draws second", async () => {
    fetchMock.mockReturnValueOnce(answer([PLAYLIST]));

    render(<SavePlaylistButton playlist={PLAYLIST} />, { wrapper });
    const saved = await screen.findByRole("button", { name: "Playlist speichern", pressed: true });

    const label = saved.querySelector(".lucide-save > path:nth-child(2)");
    expect(label?.getAttribute("d")).toMatch(/^M17 21/);
  });
});

describe("SavePlaylistButton: removing fails", () => {
  it("still removes the playlist when stopping to keep it fails, and says why in the log", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    kept.stopKeeping.mockRejectedValueOnce(new Error("no storage"));
    fetchMock
      .mockReturnValueOnce(answer([PLAYLIST]))
      .mockReturnValueOnce(answer({ ok: true }))
      .mockReturnValueOnce(answer([]));

    render(<SavePlaylistButton playlist={PLAYLIST} />, { wrapper });
    await clickOnceLoaded("Playlist speichern");
    await confirm("Entfernen");

    expect(
      await screen.findByRole("button", { name: "Playlist speichern", pressed: false }),
    ).toBeTruthy();
    await waitFor(() => {
      expect(error).toHaveBeenCalledWith("Kept List not stopped", expect.any(Error));
    });
  });

  it("keeps the phone's copies when removing the playlist fails", async () => {
    fetchMock
      .mockReturnValueOnce(answer([PLAYLIST]))
      .mockReturnValueOnce(Promise.resolve(new Response(null, { status: 500 })));

    render(<SavePlaylistButton playlist={PLAYLIST} />, { wrapper });
    await clickOnceLoaded("Playlist speichern");
    await confirm("Entfernen");

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Das hat nicht geklappt. Bitte versuche es noch einmal.",
      );
    });
    expect(kept.stopKeeping).not.toHaveBeenCalled();
  });
});

describe("UnsaveGonePlaylistButton", () => {
  it("un-saves a saved playlist that no longer loads after asking under its saved title, then offers nothing", async () => {
    // The list as the server has it: the button reads it again when the one inside mounts
    let saved = [{ ...PLAYLIST, videoCount: null }];
    fetchMock.mockImplementation((_url, init) => {
      if (init?.method === "DELETE") saved = [];
      return answer(init?.method === "DELETE" ? { ok: true } : saved);
    });

    render(<UnsaveGonePlaylistButton playlistId={ID} />, { wrapper });
    await clickOnceLoaded("Playlist speichern");
    expect((await screen.findByRole("alertdialog")).textContent).toMatch(/„KPop 2026“/);
    await confirm("Entfernen");

    expect(fetchMock).toHaveBeenCalledWith(`/api/music/playlists/${ID}`, { method: "DELETE" });
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Playlist speichern" })).toBeNull();
    });
    expect(kept.stopKeeping).toHaveBeenCalledWith(ID);
  });
});
