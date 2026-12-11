// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { SavedVideosPanel } from "@/features/music/components/saved-videos-panel";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const { play } = vi.hoisted(() => ({ play: vi.fn<(videoId: string, list: string) => void>() }));
vi.mock("@/features/music/hooks/use-playing", () => ({ usePlaying: () => ({ play }) }));
// Keeping on the phone has its own tests: here only the row of buttons it ends
vi.mock("@/features/music/components/list-actions", () => ({
  ListActions: ({ children }: { children: ReactNode }) => <div data-testid="row">{children}</div>,
}));

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);
// The server answers the list as it is now (or `status`)
let favourites: { videoId: string }[] = [];
let status = 200;
fetchMock.mockImplementation(() => Promise.resolve(Response.json(favourites, { status })));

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
  vi.restoreAllMocks();
});

describe("SavedVideosPanel", () => {
  it("lists the videos in the order saved, each playing the Favourites, without a heart", async () => {
    favourites = [entry("dQw4w9WgXcQ", "Newest"), entry("aaaaaaaaaaa", "Older")];

    showList();
    const links = await screen.findAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/music/watch/dQw4w9WgXcQ?list=WL",
      "/music/watch/aaaaaaaaaaa?list=WL",
    ]);
    expect(screen.getAllByRole("listitem")[0]?.textContent).toBe("NewestRick Astley3:32");
    // The heart is only on the Playing View
    expect(screen.queryByRole("button", { name: /Favorit/ })).toBeNull();
  });

  it("plays the Favourites from a random one, as Shuffle is on", async () => {
    favourites = [entry("dQw4w9WgXcQ", "Newest"), entry("aaaaaaaaaaa", "Older")];
    vi.spyOn(Math, "random").mockReturnValue(0.99);

    showList();
    fireEvent.click(
      within(await screen.findByTestId("row")).getByRole("button", { name: "Abspielen" }),
    );

    expect(play).toHaveBeenCalledWith("aaaaaaaaaaa", "WL");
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
    favourites = [entry("dQw4w9WgXcQ", "Never Gonna Give You Up")];
    fireEvent.click(screen.getByRole("button", { name: "Erneut versuchen" }));
    expect(await screen.findByText("Never Gonna Give You Up")).toBeTruthy();
  });
});
