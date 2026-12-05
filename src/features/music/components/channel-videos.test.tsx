// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { ChannelVideos } from "@/features/music/components/channel-videos";
import type { ChannelVideosPage } from "@/features/music/types/channel";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const ID = "UCuAXFkgsw1L7xaCfnd5JJOw";
const video = (videoId: string) => ({
  type: "video" as const,
  videoId,
  title: `Video ${videoId}`,
  author: "Rick Astley",
  lengthSeconds: 277,
  published: 0,
  thumbnail: `/api/music/stream/vi/${videoId}/mqdefault.jpg`,
});

const answer = (page: ChannelVideosPage) => Promise.resolve(Response.json(page));
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <IntlWrapper>{children}</IntlWrapper>
  </QueryClientProvider>
);
// The hook retries a failed page once, after about a second
const RETRIED = { timeout: 3000 };

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ChannelVideos", () => {
  it("lists the videos and continues with Invidious's token on request", async () => {
    fetchMock
      .mockReturnValueOnce(answer({ items: [video("aaaaaaaaaaa")], next: "4qmF=" }))
      .mockReturnValueOnce(answer({ items: [video("bbbbbbbbbbb")], next: null }));

    render(<ChannelVideos channelId={ID} />, { wrapper });

    expect(await screen.findByText("Video aaaaaaaaaaa")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(`/api/music/channel/${ID}/videos`, undefined);

    fireEvent.click(screen.getByRole("button", { name: "Mehr laden" }));

    expect(await screen.findByText("Video bbbbbbbbbbb")).toBeTruthy();
    expect(fetchMock).toHaveBeenLastCalledWith(
      `/api/music/channel/${ID}/videos?continuation=4qmF%3D`,
      undefined,
    );
    expect(screen.queryByRole("button", { name: "Mehr laden" })).toBeNull();
  });

  it("says so when the channel has no videos", async () => {
    fetchMock.mockReturnValueOnce(answer({ items: [], next: null }));

    render(<ChannelVideos channelId={ID} />, { wrapper });

    expect(await screen.findByText("Dieser Kanal hat noch keine Videos.")).toBeTruthy();
  });

  it("blames Invidious or YouTube when the videos fail to load", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 502 }));

    render(<ChannelVideos channelId={ID} />, { wrapper });

    expect((await screen.findByRole("alert", {}, RETRIED)).textContent).toMatch(/nicht erreichbar/);
  });
});
