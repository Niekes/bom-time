// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { AppGlass } from "@/components/app-glass";

describe("AppGlass", () => {
  it("renders its content on Konsta's glass, letting the page scroll through it, placed where the caller says", () => {
    render(<AppGlass className="fixed">bar</AppGlass>);

    expect(screen.getByText("bar").className).toMatch(/^k-glass .*touch-auto! fixed/);
  });
});
