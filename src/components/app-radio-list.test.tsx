// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { AppRadioList } from "@/components/app-radio-list";

const OPTIONS = [
  { value: "a", label: "Eins" },
  { value: "b", label: "Zwei" },
] as const;

describe("AppRadioList", () => {
  it("names the group, marks the chosen option and reports a tap on another", () => {
    const onChange = vi.fn<(value: string) => void>();
    render(<AppRadioList legend="Wahl" options={OPTIONS} value="a" onChange={onChange} />);

    expect(screen.getByRole("group", { name: "Wahl" })).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>("radio", { name: "Eins" }).checked).toBe(true);

    fireEvent.click(screen.getByRole("radio", { name: "Zwei" }));

    expect(onChange).toHaveBeenCalledWith("b");
  });
});
