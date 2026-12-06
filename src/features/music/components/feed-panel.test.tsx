// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { FeedPanel } from "@/features/music/components/feed-panel";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const showFeed = (body: unknown, status = 200) => {
  fetchMock.mockResolvedValueOnce(Response.json(body, { status }));
  render(<FeedPanel />, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <IntlWrapper>{children}</IntlWrapper>
      </QueryClientProvider>
    ),
  });
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("FeedPanel", () => {
  it("shows the new videos as cards", async () => {
    showFeed({
      subscribed: true,
      items: [
        {
          type: "video",
          videoId: "dQw4w9WgXcQ",
          title: "Never Gonna Give You Up",
          author: "Rick Astley",
          lengthSeconds: 212,
          published: Date.now() / 1000,
          thumbnail: "/t.jpg",
        },
      ],
    });

    const link = await screen.findByRole("link");
    expect(link.getAttribute("href")).toBe("/music/watch/dQw4w9WgXcQ?list=FEED");
    expect(fetchMock).toHaveBeenCalledWith("/api/music/feed", undefined);
  });

  it("explains how to subscribe when the user follows no channel", async () => {
    showFeed({ subscribed: false, items: [] });

    expect(await screen.findByText(/tippe auf „Abonnieren“/)).toBeTruthy();
  });

  it("says when the channels have nothing new", async () => {
    showFeed({ subscribed: true, items: [] });

    expect(await screen.findByText(/letzten 30 Tagen/)).toBeTruthy();
  });

  it("says when the Feed cannot be loaded", async () => {
    showFeed({}, 502);

    expect((await screen.findByRole("alert")).textContent).toMatch(/Feed/);
  });
});
