// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { SearchBox } from "@/features/music/components/search-box";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const { params } = vi.hoisted(() => ({ params: { value: new URLSearchParams() } }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => params.value,
  usePathname: () => "/music/search",
}));
// next/form needs the app router; a plain GET form behaves the same here
vi.mock("next/form", () => ({ default: (props: ComponentProps<"form">) => <form {...props} /> }));
const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    <IntlWrapper>{children}</IntlWrapper>
  </QueryClientProvider>
);
const type = (text: string) => {
  fireEvent.input(screen.getByRole("textbox", { name: "Suchen" }), { target: { value: text } });
};

beforeEach(() => {
  vi.clearAllMocks();
  fetchMock.mockResolvedValue(Response.json({ suggestions: ["fado amália", "fado lisboa"] }));
});

describe("SearchBox", () => {
  it("searches Music with the query it is showing", () => {
    params.value = new URLSearchParams({ search: "fado" });

    render(<SearchBox />, { wrapper });

    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Suchen" });
    expect(input.value).toBe("fado");
    expect(input.name).toBe("search");
    expect(input.closest("form")?.getAttribute("action")).toBe("/music/search");
  });

  it("switches between all results and a Playlist Search, keeping the query", () => {
    params.value = new URLSearchParams({ search: "fado" });

    render(<SearchBox />, { wrapper });

    const all = screen.getByRole("link", { name: "Alles" });
    const playlists = screen.getByRole("link", { name: "Playlists" });
    expect(all.getAttribute("href")).toBe("/music/search?search=fado");
    expect(all.getAttribute("aria-current")).toBe("page");
    expect(playlists.getAttribute("href")).toBe("/music/search?search=fado&type=playlist");
    expect(playlists.getAttribute("aria-current")).toBeNull();
  });

  it("keeps a Playlist Search when the query changes", () => {
    params.value = new URLSearchParams({ search: "fado", type: "playlist" });

    const { container } = render(<SearchBox />, { wrapper });

    const type = container.querySelector<HTMLInputElement>("input[name=type]");
    expect(type?.value).toBe("playlist");
    expect(screen.getByRole("link", { name: "Playlists" }).getAttribute("aria-current")).toBe(
      "page",
    );
  });

  it("starts empty away from the search page", () => {
    params.value = new URLSearchParams();

    render(<SearchBox />, { wrapper });

    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Suchen" }).value).toBe("");
  });
});

describe("SearchBox: Search Suggestions", () => {
  it("offers YouTube's suggestions while typing, each one a search", async () => {
    params.value = new URLSearchParams();
    render(<SearchBox />, { wrapper });

    type("fad");

    const list = await screen.findByRole("navigation", { name: "Suchvorschläge" });
    expect(fetchMock).toHaveBeenCalledWith("/api/music/search/suggestions?q=fad", undefined);
    const links = [...list.querySelectorAll("a")].map((a) => [
      a.textContent,
      a.getAttribute("href"),
    ]);
    expect(links).toEqual([
      ["fado amália", "/music/search?search=fado+am%C3%A1lia"],
      ["fado lisboa", "/music/search?search=fado+lisboa"],
    ]);
  });

  it("keeps a Playlist Search when a suggestion is picked", async () => {
    params.value = new URLSearchParams({ type: "playlist" });
    render(<SearchBox />, { wrapper });

    type("fado");

    const link = await screen.findByRole("link", { name: "fado amália" });
    expect(link.getAttribute("href")).toBe("/music/search?search=fado+am%C3%A1lia&type=playlist");
  });

  it("suggests nothing for one letter or the search shown", () => {
    params.value = new URLSearchParams({ search: "fado" });
    render(<SearchBox />, { wrapper });

    for (const text of ["f", "fado", " fado "]) type(text);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("navigation", { name: "Suchvorschläge" })).toBeNull();
  });

  it("hides the suggestions when the field is cleared", async () => {
    params.value = new URLSearchParams();
    render(<SearchBox />, { wrapper });
    type("fado");
    await screen.findByRole("navigation", { name: "Suchvorschläge" });

    fireEvent.click(screen.getByRole("button", { name: "Leeren" }));

    expect(screen.queryByRole("navigation", { name: "Suchvorschläge" })).toBeNull();
  });
});
