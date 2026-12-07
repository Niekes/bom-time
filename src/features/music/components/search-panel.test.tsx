// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { SearchPanel } from "@/features/music/components/search-panel";
import type { SearchItem, SearchPage } from "@/features/music/types/search";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const video = (videoId: string): SearchItem => ({
  type: "video",
  videoId,
  title: `Video ${videoId}`,
  author: "Amália Rodrigues",
  lengthSeconds: 222,
  published: 0,
  thumbnail: `/api/music/stream/vi/${videoId}/mqdefault.jpg`,
});
const CHANNEL: SearchItem = {
  type: "channel",
  channelId: "UC8CgXY0aUdnfMyBFnCUyUtQ",
  name: "Amália Rodrigues - Official",
  subCount: 82900,
  thumbnail: "/api/music/stream/ggpht/RSAX2nQo=s176",
};

const answer = (page: SearchPage) => Promise.resolve(Response.json(page));
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <IntlWrapper>{children}</IntlWrapper>
  </QueryClientProvider>
);
// The hook retries a failed search once, after about a second
const RETRIED = { timeout: 3000 };
const href = (name: RegExp) => screen.getByRole("link", { name }).getAttribute("href");

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SearchPanel", () => {
  it("asks for playlists only in a Playlist Search", async () => {
    fetchMock.mockReturnValueOnce(answer({ items: [], next: null }));

    render(<SearchPanel query="fado" type="playlist" />, { wrapper });

    expect(await screen.findByText("Keine Ergebnisse für diese Suche.")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/music/search?q=fado&page=1&type=playlist",
      undefined,
    );
  });

  it("lists channels and videos, each opening its page", async () => {
    fetchMock.mockReturnValueOnce(answer({ items: [CHANNEL, video("VGgIlLfVEmQ")], next: null }));

    render(<SearchPanel query="amália" />, { wrapper });

    expect(await screen.findByText("Video VGgIlLfVEmQ")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/music/search?q=am%C3%A1lia&page=1", undefined);
    expect(href(/Video VGgIlLfVEmQ/)).toBe("/music/watch/VGgIlLfVEmQ");
    expect(href(/Amália Rodrigues - Official/)).toBe("/music/channel/UC8CgXY0aUdnfMyBFnCUyUtQ");
    expect(screen.getByText("3:42")).toBeTruthy();
    expect(screen.getByText("Amália Rodrigues - Official")).toBeTruthy();
    expect(screen.getByText("82.900 Abonnenten")).toBeTruthy();
    expect([...document.querySelectorAll("img")].map((img) => img.getAttribute("src"))).toEqual([
      "/api/music/stream/ggpht/RSAX2nQo=s176",
      "/api/music/stream/vi/VGgIlLfVEmQ/mqdefault.jpg",
    ]);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("loads the next page on request, without repeating a video", async () => {
    fetchMock
      .mockReturnValueOnce(answer({ items: [video("aaaaaaaaaaa")], next: 2 }))
      .mockReturnValueOnce(
        answer({ items: [video("aaaaaaaaaaa"), video("bbbbbbbbbbb")], next: 3 }),
      );
    render(<SearchPanel query="fado" />, { wrapper });

    fireEvent.click(await screen.findByRole("button", { name: "Mehr laden" }));

    expect(await screen.findByText("Video bbbbbbbbbbb")).toBeTruthy();
    expect(fetchMock).toHaveBeenLastCalledWith("/api/music/search?q=fado&page=2", undefined);
    expect(screen.getAllByText("Video aaaaaaaaaaa")).toHaveLength(1);
  });
});

describe("SearchPanel: empty and failed", () => {
  it("says so when nothing matches", async () => {
    fetchMock.mockReturnValueOnce(answer({ items: [], next: null }));

    render(<SearchPanel query="zzqq" />, { wrapper });

    expect(await screen.findByText("Keine Ergebnisse für diese Suche.")).toBeTruthy();
  });

  it("blames Invidious or YouTube when the search fails", async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(Response.json({ error: "x" }, { status: 502 })),
    );

    render(<SearchPanel query="fado" />, { wrapper });

    expect((await screen.findByRole("alert", {}, RETRIED)).textContent).toMatch(/nicht erreichbar/);
  });

  it("keeps the results when loading more fails", async () => {
    fetchMock
      .mockReturnValueOnce(answer({ items: [video("aaaaaaaaaaa")], next: 2 }))
      .mockImplementation(() => Promise.resolve(Response.json({ error: "x" }, { status: 502 })));
    render(<SearchPanel query="fado" />, { wrapper });

    fireEvent.click(await screen.findByRole("button", { name: "Mehr laden" }));

    expect((await screen.findByRole("alert", {}, RETRIED)).textContent).toMatch(/nicht erreichbar/);
    expect(screen.getByText("Video aaaaaaaaaaa")).toBeTruthy();
  });
});

describe("SearchPanel: playlists", () => {
  it("lists playlists, each opening its page, with or without a cover", async () => {
    const playlist = (playlistId: string, thumbnail: string | null): SearchItem => ({
      type: "playlist",
      playlistId,
      title: `Playlist ${playlistId}`,
      author: "Someone",
      videoCount: 32,
      thumbnail,
    });
    fetchMock.mockReturnValueOnce(
      answer({
        items: [
          playlist(
            "PLxePK_DcKeKgkWmn6ZHauu6jAArZ52kZV",
            "/api/music/stream/vi/VGgIlLfVEmQ/mqdefault.jpg",
          ),
          playlist("PL2xePK_DcKeKgkWmn6Z", null),
        ],
        next: null,
      }),
    );

    render(<SearchPanel query="fado" />, { wrapper });

    expect(await screen.findByText("Playlist PL2xePK_DcKeKgkWmn6Z")).toBeTruthy();
    expect(href(/Playlist PLxePK/)).toBe("/music/playlist/PLxePK_DcKeKgkWmn6ZHauu6jAArZ52kZV");
    expect(screen.getAllByText("Playlist · Someone")).toHaveLength(2);
    expect(screen.getAllByText("32 Videos")).toHaveLength(2);
    expect(document.querySelectorAll("img")).toHaveLength(1);
  });
});
