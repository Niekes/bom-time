// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { germanTranslations } from "@/lib/i18n/test-translations";

const { mockRedirect } = vi.hoisted(() => ({
  mockRedirect: vi.fn<(url: string) => never>((url) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  }),
}));
vi.mock("next/navigation", () => ({ redirect: mockRedirect }));
vi.mock("next-intl/server", () => ({ getTranslations: germanTranslations }));
vi.mock("@/features/music/components/search-box", () => ({
  SearchBox: () => <search data-testid="search" />,
}));
vi.mock("@/features/music/components/search-panel", () => ({
  SearchPanel: ({ query }: { query: string }) => <div data-testid="results">{query}</div>,
}));

const { default: SearchPage } = await import("@/app/music/search/page");

const page = async (q?: string | string[]) =>
  render(await SearchPage({ searchParams: Promise.resolve(q === undefined ? {} : { search: q }) }));

afterEach(cleanup);

describe("SearchPage", () => {
  it("shows the results for a query", async () => {
    await page("  fado  ");

    expect(screen.getByRole("heading").textContent).toBe("Ergebnisse für „fado“");
    expect(screen.getByTestId("results").textContent).toBe("fado");
    // The search box sits on the Search tab itself
    expect(screen.getByTestId("search")).toBeTruthy();
  });

  it.each([
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42",
    "https://youtu.be/dQw4w9WgXcQ",
    "https://youtube.com/shorts/dQw4w9WgXcQ",
    "https://music.youtube.com/watch?v=dQw4w9WgXcQ",
  ])("opens the video for a pasted link: %s", async (link) => {
    await expect(page(link)).rejects.toThrow("NEXT_REDIRECT /music/watch/dQw4w9WgXcQ");
  });

  it("opens a pasted playlist link, or the video in it with the playlist following", async () => {
    const list = "PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17";
    await expect(page(`https://www.youtube.com/playlist?list=${list}`)).rejects.toThrow(
      `NEXT_REDIRECT /music/playlist/${list}`,
    );
    await expect(page(`https://youtu.be/dQw4w9WgXcQ?list=${list}`)).rejects.toThrow(
      `NEXT_REDIRECT /music/watch/dQw4w9WgXcQ?list=${list}`,
    );
  });

  it.each([undefined, "   ", ["a", "b"]])("asks for a query when there is none (%j)", async (q) => {
    await page(q);

    expect(screen.getByText(/Gib einen Suchbegriff ein/)).toBeTruthy();
    expect(screen.queryByTestId("results")).toBeNull();
  });
});
