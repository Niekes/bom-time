// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { SubscribeButton } from "@/features/music/components/subscribe-button";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const ID = "UCuAXFkgsw1L7xaCfnd5JJOw";
const CHANNEL = { channelId: ID, name: "Rick Astley", thumbnail: null };
const answer = (body: unknown) => Promise.resolve(Response.json(body));
// The button waits, disabled, until the user's Subscriptions are loaded
const clickWhenReady = async (name: string) => {
  const button = await screen.findByRole<HTMLButtonElement>("button", { name });
  await waitFor(() => {
    expect(button.disabled).toBe(false);
  });
  fireEvent.click(button);
};
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <IntlWrapper>{children}</IntlWrapper>
  </QueryClientProvider>
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SubscribeButton", () => {
  it("subscribes, then shows the channel as subscribed", async () => {
    fetchMock
      .mockReturnValueOnce(answer([]))
      .mockReturnValueOnce(answer({ ok: true }))
      .mockReturnValueOnce(answer([CHANNEL]));

    render(<SubscribeButton channel={CHANNEL} />, { wrapper });
    await clickWhenReady("Abonnieren");

    expect(await screen.findByRole("button", { name: "Abonniert", pressed: true })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(`/api/music/subscriptions/${ID}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Rick Astley", thumbnail: null }),
    });
  });

  it("unsubscribes a channel the user follows", async () => {
    fetchMock
      .mockReturnValueOnce(answer([CHANNEL]))
      .mockReturnValueOnce(answer({ ok: true }))
      .mockReturnValueOnce(answer([]));

    render(<SubscribeButton channel={CHANNEL} />, { wrapper });
    await clickWhenReady("Abonniert");

    expect(await screen.findByRole("button", { name: "Abonnieren" })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(`/api/music/subscriptions/${ID}`, {
      method: "DELETE",
    });
  });
});
