// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { AppGlass } from "@/components/app-glass";

describe("AppGlass", () => {
  it("renders its content on glass, placed where the caller says", () => {
    render(<AppGlass className="fixed">bar</AppGlass>);

    expect(screen.getByText("bar").className).toMatch(/backdrop-blur-xl .*fixed$/);
  });
});
