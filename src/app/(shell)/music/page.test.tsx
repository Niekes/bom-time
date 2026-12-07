// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/features/music/utils/test-intl";
import { germanTranslations } from "@/lib/i18n/test-translations";

vi.mock("next-intl/server", () => ({ getTranslations: germanTranslations }));
const { mockGetUser, mockHasKey } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockHasKey: vi.fn<(userId: string) => Promise<boolean>>(),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/weather/server/weather", () => ({ hasWeatherKey: mockHasKey }));
vi.mock("@/features/music/components/recently-played", () => ({
  RecentlyPlayed: () => <div data-testid="recent" />,
}));
vi.mock("@/features/weather/components/weather-panel", () => ({
  WeatherPanel: ({ hasKey }: { hasKey: boolean }) => (
    <div data-testid="weather">{String(hasKey)}</div>
  ),
}));

const { default: MusicPage } = await import("@/app/(shell)/music/page");

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1" });
  mockHasKey.mockResolvedValue(true);
});

describe("MusicPage", () => {
  it("shows the Weather, then what the user played last, under the Start title, without the Favourites", async () => {
    const { container } = render(await MusicPage(), { wrapper: IntlWrapper });

    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual(["Start"]);
    const order = [...container.querySelectorAll("[data-testid]")].map((el) =>
      el.getAttribute("data-testid"),
    );
    expect(order).toEqual(["weather", "recent"]);
    expect(screen.getByTestId("weather").textContent).toBe("true");
    expect(mockHasKey).toHaveBeenCalledWith("u1");
  });

  it("tells the Weather there is no key without a session", async () => {
    mockGetUser.mockResolvedValue(null);
    render(await MusicPage(), { wrapper: IntlWrapper });

    expect(screen.getByTestId("weather").textContent).toBe("false");
    expect(mockHasKey).not.toHaveBeenCalled();
  });
});
