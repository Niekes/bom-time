// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { SearchBox } from "@/features/music/components/search-box";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const { params } = vi.hoisted(() => ({ params: { value: new URLSearchParams() } }));
vi.mock("next/navigation", () => ({ useSearchParams: () => params.value }));
// next/form needs the app router; a plain GET form behaves the same here
vi.mock("next/form", () => ({ default: (props: ComponentProps<"form">) => <form {...props} /> }));

describe("SearchBox", () => {
  it("searches Music with the query it is showing", () => {
    params.value = new URLSearchParams({ q: "fado" });

    render(<SearchBox />, { wrapper: IntlWrapper });

    const input = screen.getByRole<HTMLInputElement>("searchbox", { name: "Suchen" });
    expect(input.value).toBe("fado");
    expect(input.name).toBe("q");
    expect(input.closest("form")?.getAttribute("action")).toBe("/music/search");
  });

  it("starts empty away from the search page", () => {
    params.value = new URLSearchParams();

    render(<SearchBox />, { wrapper: IntlWrapper });

    expect(screen.getAllByRole<HTMLInputElement>("searchbox").at(-1)?.value).toBe("");
  });
});
