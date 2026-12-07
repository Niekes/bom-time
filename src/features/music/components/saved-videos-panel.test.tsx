// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { SavedVideosPanel } from "@/features/music/components/saved-videos-panel";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);
// The server: a read answers the list as it is now (or `status`), a DELETE takes the video off it
let favourites: { videoId: string }[] = [];
let status = 200;
fetchMock.mockImplementation((input, init) => {
  if (init?.method === "DELETE") {
    favourites = favourites.filter((f) => !(input as string).endsWith(f.videoId));
    return Promise.resolve(Response.json({ ok: true }));
  }
  return Promise.resolve(Response.json(favourites, { status }));
});

const entry = (videoId: string, title: string) => ({
  videoId,
  title,
  author: "Rick Astley",
  authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
  lengthSeconds: 212,
});
const showList = () =>
  render(<SavedVideosPanel />, {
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

describe("SavedVideosPanel", () => {
  it("lists the videos in the order saved, each playing the Favourites, and unmarks one with its heart", async () => {
    favourites = [entry("dQw4w9WgXcQ", "Newest"), entry("aaaaaaaaaaa", "Older")];

    showList();
    const links = await screen.findAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/music/watch/dQw4w9WgXcQ?list=WL",
      "/music/watch/aaaaaaaaaaa?list=WL",
    ]);
    fireEvent.click(
      await screen.findByRole("button", { name: "„Newest“ als Favorit markieren", pressed: true }),
    );

    await waitFor(() => {
      expect(screen.queryByText("Newest")).toBeNull();
    });
    expect(screen.getByText("Older")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/music/saved-videos/dQw4w9WgXcQ", {
      method: "DELETE",
    });
  });
});

describe("SavedVideosPanel: empty or failed", () => {
  it("says when the list is empty or cannot be loaded", async () => {
    favourites = [];
    showList();
    expect(await screen.findByText(/mit dem Herz markierst/)).toBeTruthy();
    cleanup();

    status = 502;
    showList();
    expect((await screen.findByRole("alert")).textContent).toMatch(/nicht geladen/);
    status = 200;
  });
});
