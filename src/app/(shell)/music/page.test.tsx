// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/features/music/utils/test-intl";
import { germanTranslations } from "@/lib/i18n/test-translations";

vi.mock("next-intl/server", () => ({ getTranslations: germanTranslations }));
const { mockWeatherConfigured, mockPhotoConfigured, mockGetPhoto } = vi.hoisted(() => ({
  mockWeatherConfigured: vi.fn<() => boolean>(),
  mockPhotoConfigured: vi.fn<() => boolean>(),
  mockGetPhoto: vi.fn<() => Promise<unknown>>(),
}));
vi.mock("@/features/weather/server/weather", () => ({ weatherConfigured: mockWeatherConfigured }));
vi.mock("@/features/photo/server/photo", () => ({
  photoConfigured: mockPhotoConfigured,
  getPhotoOfTheDay: mockGetPhoto,
}));
// The panel gets the server's search for today's photo as it runs, so the page need not wait
const pending = Promise.resolve({ ok: false });
vi.mock("@/features/photo/components/photo-panel", () => ({
  PhotoPanel: ({ photo }: { photo: Promise<unknown> }) => (
    <div data-testid="photo">{String(photo === pending)}</div>
  ),
}));
vi.mock("@/features/weather/components/weather-panel", () => ({
  WeatherPanel: () => <div data-testid="weather" />,
}));

const { default: MusicPage } = await import("@/app/(shell)/music/page");

beforeEach(() => {
  vi.clearAllMocks();
  mockWeatherConfigured.mockReturnValue(true);
  mockPhotoConfigured.mockReturnValue(true);
  mockGetPhoto.mockReturnValue(pending);
});

describe("MusicPage", () => {
  it("shows the Weather, then the Photo of the Day under the Start title: the Favourites and history live in the Library", async () => {
    const { container } = render(await MusicPage(), { wrapper: IntlWrapper });

    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual(["Start"]);
    const order = [...container.querySelectorAll("[data-testid]")].map((el) =>
      el.getAttribute("data-testid"),
    );
    expect(order).toEqual(["weather", "photo"]);
    expect(screen.getByTestId("photo").textContent).toBe("true");
    expect(mockGetPhoto).toHaveBeenCalledWith();
  });

  it("has no Photo of the Day while Immich is not set up", async () => {
    mockPhotoConfigured.mockReturnValue(false);
    render(await MusicPage(), { wrapper: IntlWrapper });

    expect(screen.getByTestId("weather")).toBeTruthy();
    expect(screen.queryByTestId("photo")).toBeNull();
    expect(mockGetPhoto).not.toHaveBeenCalled();
  });

  it("has no Weather while the server has no Weather key", async () => {
    mockWeatherConfigured.mockReturnValue(false);
    render(await MusicPage(), { wrapper: IntlWrapper });

    expect(screen.queryByTestId("weather")).toBeNull();
    expect(screen.getByTestId("photo")).toBeTruthy();
  });
});
