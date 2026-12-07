// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { PlaylistsPanel } from "@/features/music/components/playlists-panel";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);
// The folder picker asks for the user's Folders (none); every other call gets the next queued answer
const queued: Promise<Response>[] = [];
fetchMock.mockImplementation((url) =>
  url === "/api/music/folders"
    ? Promise.resolve(Response.json([]))
    : (queued.shift() ?? Promise.resolve(Response.json({}, { status: 500 }))),
);

const NEWEST = {
  playlistId: "PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17",
  title: "Newest",
  author: "Top Charts",
  available: true,
  folderId: null,
};
const OLDER = {
  playlistId: "PLxePK_DcKeKgkWmn6ZHauu6jAArZ52kZV",
  title: "Older",
  author: "B",
  available: false,
  folderId: null,
};
const answer = (body: unknown, status = 200) => Promise.resolve(Response.json(body, { status }));
const showList = () =>
  render(<PlaylistsPanel />, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <IntlWrapper>{children}</IntlWrapper>
      </QueryClientProvider>
    ),
  });

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("PlaylistsPanel", () => {
  it("lists the Saved Playlists in the order saved, each opening its page, marks one that no longer loads, and removes one", async () => {
    queued.push(answer([NEWEST, OLDER]), answer({ ok: true }), answer([OLDER]));

    showList();
    const links = await screen.findAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      `/music/playlist/${NEWEST.playlistId}`,
      `/music/playlist/${OLDER.playlistId}`,
    ]);
    expect(screen.getByText("Top Charts")).toBeTruthy();
    expect(screen.getByText(/auf YouTube gelöscht oder privat/)).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "„Newest“ aus deinen Playlists entfernen" }),
    );

    await screen.findByText("Older");
    expect(screen.queryByText("Newest")).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(`/api/music/playlists/${NEWEST.playlistId}`, {
      method: "DELETE",
    });
  });

  it("says when there are none or they cannot be loaded", async () => {
    queued.push(answer([]));
    showList();
    expect(await screen.findByText(/die du speicherst/)).toBeTruthy();
    cleanup();

    queued.push(answer({}, 502));
    showList();
    expect((await screen.findByRole("alert")).textContent).toMatch(/nicht geladen/);
  });
});
