// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { AppGlass } from "@/components/app-glass";
import { AppRoot } from "@/components/app-root";

describe("AppGlass", () => {
  it("renders its content on Konsta's glass, letting the page scroll through it, placed where the caller says", () => {
    render(<AppGlass className="fixed">bar</AppGlass>);

    expect(screen.getByText("bar").className).toMatch(/^k-glass .*touch-auto! fixed/);
  });

  it("is a flat pane unless raised, which keeps Konsta's edge shadow like the tab bar's", () => {
    render(
      <AppRoot>
        <AppGlass>flat</AppGlass>
        <AppGlass raised>raised</AppGlass>
      </AppRoot>,
    );

    expect(screen.getByText("flat").className).not.toMatch(/shadow-ios/);
    expect(screen.getByText("raised").className).toMatch(/shadow-ios-light-glass/);
  });
});
