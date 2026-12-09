// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { PlaylistsPanel } from "@/features/music/components/playlists-panel";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const NEWEST = {
  playlistId: "PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17",
  title: "Newest",
  author: "Top Charts",
  videoCount: 42,
};
const OLDER = {
  playlistId: "PLxePK_DcKeKgkWmn6ZHauu6jAArZ52kZV",
  title: "Older",
  author: "B",
  videoCount: null,
};
const answer = (body: unknown, status = 200) => {
  fetchMock.mockResolvedValueOnce(Response.json(body, { status }));
};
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
  it("lists the Saved Playlists in the order saved, each opening its page with its channel and video count, one that no longer loads saying so, and none removable here", async () => {
    answer([NEWEST, OLDER]);

    showList();
    const links = await screen.findAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      `/music/playlist/${NEWEST.playlistId}`,
      `/music/playlist/${OLDER.playlistId}`,
    ]);
    expect(links[0]?.textContent).toBe("NewestTop Charts42 Videos");
    expect(links[1]?.textContent).toMatch(/^Older.*auf YouTube gelöscht oder privat/);
    expect(links[1]?.textContent).not.toMatch(/Videos/);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("says when there are none or they cannot be loaded", async () => {
    answer([]);
    showList();
    expect(await screen.findByText(/die du speicherst/)).toBeTruthy();
    cleanup();

    answer({}, 502);
    showList();
    expect((await screen.findByRole("alert")).textContent).toMatch(/nicht geladen/);

    // An installed app has no reload button: the list loads again from here
    answer([NEWEST]);
    fireEvent.click(screen.getByRole("button", { name: "Erneut versuchen" }));
    expect(await screen.findByText("Newest")).toBeTruthy();
  });
});
