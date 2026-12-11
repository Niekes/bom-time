// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { PhotoPanel } from "@/features/photo/components/photo-panel";
import type { PhotoOfTheDay, PhotoResult } from "@/features/photo/types/photo";
import { de } from "@/lib/i18n/messages/de";
import { pt } from "@/lib/i18n/messages/pt";

const photo = (over: Partial<PhotoOfTheDay> = {}): PhotoResult => ({
  ok: true,
  photo: {
    id: "a1",
    place: "Lisbon, Portugal",
    // Taken late in the evening: the camera's own date, which no time zone may move
    takenAt: "2019-03-12T23:30:00.000Z",
    ...over,
  },
});

const renderPanel = (result: Promise<PhotoResult>, locale: "de" | "pt-BR" = "de") =>
  render(
    <NextIntlClientProvider locale={locale} messages={locale === "de" ? de : pt}>
      <PhotoPanel photo={result} />
    </NextIntlClientProvider>,
  );

// The server's answer, already there: act awaits the panel taking it
const show = (result: PhotoResult, locale: "de" | "pt-BR" = "de") =>
  act(() => Promise.resolve(renderPanel(Promise.resolve(result), locale)));

const tileOf = (title: string) => {
  const tile = screen.getByRole("region", { name: title }).querySelector(".k-card");
  if (!(tile instanceof HTMLElement)) throw new Error("no tile");
  return tile;
};

beforeEach(() => {
  vi.stubGlobal("navigator", { onLine: true });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("PhotoPanel with a photo", () => {
  it("shows the whole photo over a blurred copy, with where and when it was taken", async () => {
    await show(photo());

    const whole = await screen.findByRole("img", { name: "Ein Foto aus eurem Album" });
    // next/image sets the src again to catch an error before hydration, which makes it absolute
    const picture = /^[^?]*\/api\/photo-of-the-day\/image\?id=a1$/;
    expect(whole.getAttribute("src")).toMatch(picture);
    expect(whole.getAttribute("fetchpriority")).toBe("high");
    expect(whole.getAttribute("loading")).toBe("eager");
    expect(whole.className).toContain("object-contain");
    const tile = tileOf("Foto des Tages");
    const copy = [...tile.querySelectorAll("img")].find((img) => img !== whole);
    expect(copy?.src).toMatch(picture);
    expect(copy?.getAttribute("alt")).toBe("");
    expect(copy?.className).toMatch(/object-cover.*blur/);
    expect(within(tile).getByText("Lisbon, Portugal")).toBeTruthy();
    expect(within(tile).getByText("12. März 2019")).toBeTruthy();
  });

  it("tells the date in the user's Language", async () => {
    await show(photo(), "pt-BR");

    expect(await screen.findByText("12 de março de 2019")).toBeTruthy();
    expect(screen.getByRole("heading").textContent).toBe("Foto do dia");
  });

  it("names only what is known of the place and the date", async () => {
    const { unmount } = await show(photo({ place: null }));

    await screen.findByText("12. März 2019");
    expect(screen.queryByText("Lisbon, Portugal")).toBeNull();
    unmount();

    await show(photo({ place: null, takenAt: null }));

    await screen.findByRole("img", { name: "Ein Foto aus eurem Album" });
    expect(tileOf("Foto des Tages").textContent).toBe("");
  });
});

describe("PhotoPanel with no photo to show", () => {
  it("fills its Tile with the placeholder while the photo loads", async () => {
    await act(() => Promise.resolve(renderPanel(new Promise(() => {}))));

    expect(tileOf("Foto des Tages").getAttribute("aria-busy")).toBe("true");
  });

  it("says so in its Tile when the picture does not come", async () => {
    await show(photo());

    fireEvent.error(screen.getByRole("img", { name: "Ein Foto aus eurem Album" }));

    expect(screen.getByText(/gerade nicht verfügbar/)).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("says so in its Tile when Immich has none", async () => {
    await show({ ok: false });

    expect(await screen.findByText(/gerade nicht verfügbar/)).toBeTruthy();
    expect(tileOf("Foto des Tages").getAttribute("aria-busy")).toBe("false");
  });

  it("shows nothing Offline, even with a photo", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    const { container } = await show(photo());

    expect(container.textContent).toBe("");
  });
});
