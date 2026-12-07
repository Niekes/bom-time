// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { AppToggle } from "@/components/app-toggle";

describe("AppToggle", () => {
  it("is named by its text and reports a flip", () => {
    const onChange = vi.fn<(checked: boolean) => void>();
    render(<AppToggle label="Zufällig" checked={false} onChange={onChange} />);

    const toggle = screen.getByRole<HTMLInputElement>("checkbox", { name: "Zufällig" });
    expect(toggle.checked).toBe(false);
    fireEvent.click(toggle);

    expect(onChange).toHaveBeenCalledWith(true);
  });
});
