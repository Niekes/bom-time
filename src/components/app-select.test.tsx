// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { AppSelect } from "@/components/app-select";

describe("AppSelect", () => {
  it("is named by its label and 44px high", () => {
    render(
      <AppSelect label="Verschieben" defaultValue="b">
        <option value="a">A</option>
        <option value="b">B</option>
      </AppSelect>,
    );

    const select = screen.getByRole<HTMLSelectElement>("combobox", { name: "Verschieben" });
    expect(select.value).toBe("b");
    expect(select.className).toMatch(/\bh-11\b/);
  });
});
