// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { SearchBox } from "@/features/music/components/search-box";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const { params } = vi.hoisted(() => ({ params: { value: new URLSearchParams() } }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => params.value,
  usePathname: () => "/music/search",
}));
// next/form needs the app router; a plain GET form behaves the same here
vi.mock("next/form", () => ({ default: (props: ComponentProps<"form">) => <form {...props} /> }));

describe("SearchBox", () => {
  it("searches Music with the query it is showing", () => {
    params.value = new URLSearchParams({ search: "fado" });

    render(<SearchBox />, { wrapper: IntlWrapper });

    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Suchen" });
    expect(input.value).toBe("fado");
    expect(input.name).toBe("search");
    expect(input.closest("form")?.getAttribute("action")).toBe("/music/search");
  });

  it("switches between all results and a Playlist Search, keeping the query", () => {
    params.value = new URLSearchParams({ search: "fado" });

    render(<SearchBox />, { wrapper: IntlWrapper });

    const all = screen.getByRole("link", { name: "Alles" });
    const playlists = screen.getByRole("link", { name: "Playlists" });
    expect(all.getAttribute("href")).toBe("/music/search?search=fado");
    expect(all.getAttribute("aria-current")).toBe("page");
    expect(playlists.getAttribute("href")).toBe("/music/search?search=fado&type=playlist");
    expect(playlists.getAttribute("aria-current")).toBeNull();
  });

  it("keeps a Playlist Search when the query changes", () => {
    params.value = new URLSearchParams({ search: "fado", type: "playlist" });

    const { container } = render(<SearchBox />, { wrapper: IntlWrapper });

    const type = container.querySelector<HTMLInputElement>("input[name=type]");
    expect(type?.value).toBe("playlist");
    expect(screen.getByRole("link", { name: "Playlists" }).getAttribute("aria-current")).toBe(
      "page",
    );
  });

  it("starts empty away from the search page", () => {
    params.value = new URLSearchParams();

    render(<SearchBox />, { wrapper: IntlWrapper });

    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Suchen" }).value).toBe("");
  });
});
