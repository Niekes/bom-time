// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { SavedVideosPanel } from "@/features/music/components/saved-videos-panel";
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

const entry = (videoId: string, title: string) => ({
  videoId,
  title,
  author: "Rick Astley",
  authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
  lengthSeconds: 212,
  folderId: null,
});
const answer = (body: unknown, status = 200) => Promise.resolve(Response.json(body, { status }));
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
  it("lists the videos in the order saved, each playing on down the list, and removes one", async () => {
    queued.push(
      answer([entry("dQw4w9WgXcQ", "Newest"), entry("aaaaaaaaaaa", "Older")]),
      answer({ ok: true }),
      answer([entry("aaaaaaaaaaa", "Older")]),
    );

    showList();
    const links = await screen.findAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/music/watch/dQw4w9WgXcQ?list=WL",
      "/music/watch/aaaaaaaaaaa?list=WL",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "„Newest“ aus deinen Songs entfernen" }));

    await screen.findByText("Older");
    expect(screen.queryByText("Newest")).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith("/api/music/saved-videos/dQw4w9WgXcQ", {
      method: "DELETE",
    });
  });

  it("says when the list is empty or cannot be loaded", async () => {
    queued.push(answer([]));
    showList();
    expect(await screen.findByText(/die du speicherst/)).toBeTruthy();
    cleanup();

    queued.push(answer({}, 502));
    showList();
    expect((await screen.findByRole("alert")).textContent).toMatch(/nicht geladen/);
  });
});
