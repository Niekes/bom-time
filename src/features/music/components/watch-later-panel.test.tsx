// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { WatchLaterPanel } from "@/features/music/components/watch-later-panel";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const entry = (videoId: string, title: string) => ({
  videoId,
  title,
  author: "Rick Astley",
  authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
  lengthSeconds: 212,
});
const answer = (body: unknown, status = 200) => Promise.resolve(Response.json(body, { status }));
const showList = () =>
  render(<WatchLaterPanel />, {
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

describe("WatchLaterPanel", () => {
  it("lists the videos in the order saved, each playing on down the list, and removes one", async () => {
    fetchMock
      .mockReturnValueOnce(answer([entry("dQw4w9WgXcQ", "Newest"), entry("aaaaaaaaaaa", "Older")]))
      .mockReturnValueOnce(answer({ ok: true }))
      .mockReturnValueOnce(answer([entry("aaaaaaaaaaa", "Older")]));

    showList();
    const links = await screen.findAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/music/watch/dQw4w9WgXcQ?list=WL",
      "/music/watch/aaaaaaaaaaa?list=WL",
    ]);
    fireEvent.click(
      screen.getByRole("button", { name: "„Newest“ aus „Später ansehen“ entfernen" }),
    );

    await screen.findByText("Older");
    expect(screen.queryByText("Newest")).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith("/api/music/watch-later/dQw4w9WgXcQ", {
      method: "DELETE",
    });
  });

  it("says when the list is empty or cannot be loaded", async () => {
    fetchMock.mockReturnValueOnce(answer([]));
    showList();
    expect(await screen.findByText(/für später merkst/)).toBeTruthy();
    cleanup();

    fetchMock.mockReturnValueOnce(answer({}, 502));
    showList();
    expect((await screen.findByRole("alert")).textContent).toMatch(/nicht geladen/);
  });
});
