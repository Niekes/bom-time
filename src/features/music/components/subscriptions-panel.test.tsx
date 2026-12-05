// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { SubscriptionsPanel } from "@/features/music/components/subscriptions-panel";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const ID = "UCuAXFkgsw1L7xaCfnd5JJOw";
const answer = (body: unknown) => Promise.resolve(Response.json(body));
const render_ = () =>
  render(<SubscriptionsPanel />, {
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

describe("SubscriptionsPanel", () => {
  it("lists the channels and unsubscribes one", async () => {
    fetchMock
      .mockReturnValueOnce(
        answer([{ channelId: ID, name: "Rick Astley", thumbnail: "/api/music/stream/ggpht/abc" }]),
      )
      .mockReturnValueOnce(answer({ ok: true }))
      .mockReturnValueOnce(answer([]));

    render_();
    const link = await screen.findByRole("link", { name: "Rick Astley" });
    expect(link.getAttribute("href")).toBe(`/music/channel/${ID}`);
    fireEvent.click(screen.getByRole("button", { name: "„Rick Astley“ nicht mehr abonnieren" }));

    expect(await screen.findByText("Du hast noch keine Kanäle abonniert.")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(`/api/music/subscriptions/${ID}`, { method: "DELETE" });
  });

  it("says when the list cannot be loaded", async () => {
    fetchMock.mockReturnValueOnce(Promise.resolve(Response.json({}, { status: 502 })));

    render_();

    expect((await screen.findByRole("alert")).textContent).toMatch(/nicht geladen/);
  });
});
