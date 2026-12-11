// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { Search } from "@/app/(shell)/search";
import { IntlWrapper } from "@/lib/i18n/test-intl";
import { stubDialog } from "@/lib/test-dialog";

const song = (videoId: string, title: string, author: string) => ({ videoId, title, author });
// The Library as loaded, or not yet
const { library } = vi.hoisted(() => ({ library: { loaded: true } }));
vi.mock("@/features/music/api/use-saved-videos", () => ({
  useSavedVideos: () => ({ data: library.loaded ? [song("v1", "Envolver", "Anitta")] : undefined }),
}));
vi.mock("@/features/music/api/use-history", () => ({
  useHistory: () => ({
    data: library.loaded
      ? [song("v1", "Envolver", "Anitta"), song("v2", "Garota de Ipanema", "Tom Jobim")]
      : undefined,
  }),
}));
vi.mock("@/features/music/api/use-saved-playlists", () => ({
  useSavedPlaylists: () => ({
    data: library.loaded ? [{ playlistId: "PL1", title: "Bossa", author: "Anitta" }] : undefined,
  }),
}));
const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    <IntlWrapper>{children}</IntlWrapper>
  </QueryClientProvider>
);
const open = () => {
  render(<Search />, { wrapper });
  fireEvent.click(screen.getByRole("button", { name: "Suchen" }));
};
const type = (text: string) => {
  fireEvent.input(screen.getByRole("textbox", { name: "Suchen" }), { target: { value: text } });
};
const results = () => within(screen.getByRole("navigation", { name: "Suchen" }));

beforeEach(() => {
  library.loaded = true;
  fetchMock.mockImplementation(() =>
    Promise.resolve(Response.json([{ slug: "feijoada", title: "Feijoada" }])),
  );
  stubDialog();
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
});

describe("Search", () => {
  it("opens on the glass button with the field focused and a hint", () => {
    open();

    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Suchen" }));
    expect(
      screen.getByText("Finde deine Songs, Playlists, Rezepte und Einstellungen.").tagName,
    ).toBe("OUTPUT");
  });

  it("lists each Song once and the Playlist by Channel, each showing what it is, then YouTube", () => {
    open();
    type("anitta");

    const links = results().getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/music/watch/v1",
      "/music/playlist/PL1",
      "/music/search?search=anitta",
    ]);
    expect(results().getByText("Song")).toBeDefined();
    expect(results().getByText("Playlist")).toBeDefined();
    expect(links[2]?.textContent).toContain("Auf YouTube suchen: „anitta“");
    expect(screen.getByText("2 Treffer").tagName).toBe("OUTPUT");
  });
});

describe("Search results", () => {
  it("finds a Recipe and a setting, and closes emptied once one is picked", async () => {
    open();
    type("feijoda");
    expect((await results().findByRole("link", { name: /Feijoada/ })).getAttribute("href")).toBe(
      "/dashboard/recipes/feijoada",
    );
    expect(fetchMock).toHaveBeenCalledWith("/api/recipes", undefined);
    type("darstellung");
    const setting = results().getAllByRole("link")[0];
    expect(setting?.getAttribute("href")).toBe("/dashboard/profile#theme");

    act(() => {
      setting?.click();
    });
    expect(screen.queryByRole("navigation", { name: "Suchen" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Suchen" }));
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Suchen" }).value).toBe("");
    expect(screen.queryByRole("navigation", { name: "Suchen" })).toBeNull();
  });

  it("says when nothing matches, and offers no YouTube Search offline", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    open();
    type("xyzzy");

    expect(screen.getByText("Nichts gefunden.").tagName).toBe("OUTPUT");
    expect(screen.queryByRole("navigation", { name: "Suchen" })).toBeNull();
  });

  it("finds the settings while the Library loads and the Recipes fail", () => {
    library.loaded = false;
    fetchMock.mockResolvedValue(Response.json({ error: "Down" }, { status: 500 }));
    open();
    type("anitta");

    expect(screen.getByText("Nichts gefunden.").tagName).toBe("OUTPUT");
    type("sprache");
    expect(results().getAllByRole("link")[0]?.getAttribute("href")).toBe(
      "/dashboard/profile#language",
    );
  });
});
