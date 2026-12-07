// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { AppChoiceList } from "@/components/app-choice-list";

const OPTIONS = [
  { value: "a", label: "Eins" },
  { value: "b", label: "Zwei" },
] as const;
const onChange = vi.fn<(value: string, on: boolean) => void>();

describe("AppChoiceList", () => {
  it("offers one choice as radios under a named group, and reports a tap", () => {
    render(<AppChoiceList legend="Wahl" options={OPTIONS} checked={["a"]} onChange={onChange} />);

    expect(screen.getByRole("group", { name: "Wahl" })).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>("radio", { name: "Eins" }).checked).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "Zwei" }));

    expect(onChange).toHaveBeenCalledWith("b", true);
  });
});

describe("AppChoiceList multiple", () => {
  it("offers several as checkboxes", () => {
    render(
      <AppChoiceList
        legend="Wahl"
        options={OPTIONS}
        checked={["a"]}
        multiple
        onChange={onChange}
      />,
    );

    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "Eins" }).checked).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: "Zwei" }));

    expect(onChange).toHaveBeenCalledWith("b", true);
  });
});
