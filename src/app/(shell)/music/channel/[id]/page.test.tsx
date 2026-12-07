// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import type { getChannel } from "@/features/music/server/channel";
import { IntlWrapper } from "@/features/music/utils/test-intl";
import { germanTranslations } from "@/lib/i18n/test-translations";

const { mockGetChannel, mockNotFound } = vi.hoisted(() => ({
  mockGetChannel: vi.fn<typeof getChannel>(),
  mockNotFound: vi.fn<() => never>(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));
vi.mock("@/features/music/server/channel", () => ({ getChannel: mockGetChannel }));
vi.mock("next/navigation", () => ({ notFound: mockNotFound, useRouter: vi.fn<() => object>() }));
vi.mock("next-intl/server", () => ({ getTranslations: germanTranslations }));
vi.mock("@/features/music/components/channel-videos", () => ({
  ChannelVideos: ({ channelId }: { channelId: string }) => <div data-testid={channelId} />,
}));

vi.mock("@/features/music/components/subscribe-button", () => ({
  SubscribeButton: ({ channel }: { channel: { name: string } }) => (
    <div data-testid="subscribe">{channel.name}</div>
  ),
}));

const { default: ChannelPage } = await import("@/app/(shell)/music/channel/[id]/page");

const ID = "UCuAXFkgsw1L7xaCfnd5JJOw";
const page = async (id: string) =>
  render(await ChannelPage({ params: Promise.resolve({ id }) }), { wrapper: IntlWrapper });

describe("ChannelPage", () => {
  it("shows the channel's name, avatar, subscribers and description, then its videos", async () => {
    mockGetChannel.mockResolvedValue({
      ok: true,
      channel: {
        channelId: ID,
        name: "Rick Astley",
        subCount: 4560000,
        description: "Swinging Christmas",
        thumbnail: "/api/music/stream/ggpht/abc=s176",
      },
    });

    await page(ID);

    expect(mockGetChannel).toHaveBeenCalledWith(ID);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Rick Astley");
    expect(screen.getByText("4.560.000 Abonnenten")).toBeTruthy();
    expect(screen.getByText("Swinging Christmas")).toBeTruthy();
    expect(screen.getByTestId("subscribe").textContent).toBe("Rick Astley");
    expect(document.querySelector("img")?.getAttribute("src")).toBe(
      "/api/music/stream/ggpht/abc=s176",
    );
    expect(screen.getByTestId(ID)).toBeTruthy();
  });

  it("is a 404 for an unknown channel", async () => {
    mockGetChannel.mockResolvedValue({ ok: false, reason: "notFound" });

    await expect(page("nope")).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("blames Invidious or YouTube when the backend is down", async () => {
    mockGetChannel.mockResolvedValue({ ok: false, reason: "upstream" });

    await page(ID);

    expect(screen.getByRole("alert").textContent).toMatch(/nicht erreichbar/);
  });
});
