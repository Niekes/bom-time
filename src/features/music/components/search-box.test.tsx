// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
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
const field = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Suchen" });
const type = (text: string) => {
  act(() => {
    field().focus();
  });
  fireEvent.input(field(), { target: { value: text } });
};
const list = () => screen.queryByRole("navigation", { name: "Suchvorschläge" });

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

    const shown = await screen.findByRole("navigation", { name: "Suchvorschläge" });
    expect(fetchMock).toHaveBeenCalledWith("/api/music/search/suggestions?q=fad", undefined);
    const links = [...shown.querySelectorAll("a")].map((a) => [a.textContent, a.href]);
    expect(links).toEqual([
      ["fado amália", "http://localhost:3000/music/search?search=fado+am%C3%A1lia"],
      ["fado lisboa", "http://localhost:3000/music/search?search=fado+lisboa"],
    ]);
  });

  it("keeps a Playlist Search when a suggestion is picked", async () => {
    params.value = new URLSearchParams({ type: "playlist" });
    render(<SearchBox />, { wrapper });

    type("fado");

    const link = await screen.findByRole("link", { name: "fado amália" });
    expect(link.getAttribute("href")).toBe("/music/search?search=fado+am%C3%A1lia&type=playlist");
  });

  it("leaves out the search already shown", async () => {
    params.value = new URLSearchParams({ search: "fado amália " });
    render(<SearchBox />, { wrapper });

    type("fado");

    await screen.findByRole("link", { name: "fado lisboa" });
    expect(screen.queryByRole("link", { name: "fado amália" })).toBeNull();
  });

  it("suggests nothing for one letter or the search shown", () => {
    params.value = new URLSearchParams({ search: "fado" });
    render(<SearchBox />, { wrapper });

    for (const text of ["f", "fado", " fado "]) type(text);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(list()).toBeNull();
  });
});

describe("SearchBox: hiding Search Suggestions", () => {
  it("hides them when the field loses focus, but not when one is pressed", async () => {
    params.value = new URLSearchParams();
    render(<SearchBox />, { wrapper });
    type("fado");
    const link = await screen.findByRole("link", { name: "fado amália" });

    // Pressing or tabbing onto a suggestion keeps the list, so the tap still lands
    expect(fireEvent.mouseDown(link)).toBe(false);
    act(() => {
      link.focus();
    });
    expect(list()).not.toBeNull();

    act(() => {
      link.blur();
    });
    expect(list()).toBeNull();

    act(() => {
      field().focus();
    });
    expect(list()).not.toBeNull();
  });

  it("hides them when the field is emptied or the search submitted", async () => {
    params.value = new URLSearchParams();
    render(<SearchBox />, { wrapper });
    type("fado");
    await screen.findByRole("navigation", { name: "Suchvorschläge" });

    // Konsta's round glass button beside the field: the only way to empty it
    const [cancel] = screen.getAllByRole("button", { name: "Abbrechen" });
    if (cancel) fireEvent.click(cancel);
    expect(list()).toBeNull();

    type("fado");
    await screen.findByRole("navigation", { name: "Suchvorschläge" });
    fireEvent.submit(field());
    expect(list()).toBeNull();
  });
});
