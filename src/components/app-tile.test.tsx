// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { AppTile } from "@/components/app-tile";

const tileOf = (title: string) => {
  const region = screen.getByRole("region", { name: title });
  return region.querySelector(".k-card");
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AppTile", () => {
  it("shows its content under its heading, in a tile a little wider than tall", () => {
    render(<AppTile title="Wetter">inhalt</AppTile>);

    const tile = tileOf("Wetter");
    expect(within(screen.getByRole("region")).getByRole("heading").textContent).toBe("Wetter");
    expect(tile?.textContent).toBe("inhalt");
    expect(tile?.className).toContain("aspect-4/3");
    // Clipped, not hidden: no scroll container, so content taller than 4:3 grows the tile, never cut off
    expect(tile?.className).toContain("overflow-clip!");
    expect(tile?.getAttribute("aria-busy")).toBe("false");
  });

  it("sits right under its heading, without Konsta's own margin above and below", () => {
    render(<AppTile title="Wetter">inhalt</AppTile>);

    expect(tileOf("Wetter")?.className).toContain("m-0!");
  });

  it("takes another shape when the Tile asks for one", () => {
    render(
      <AppTile title="Wetter" className="aspect-auto">
        inhalt
      </AppTile>,
    );

    expect(tileOf("Wetter")?.className).toContain("aspect-auto");
    expect(tileOf("Wetter")?.className).not.toContain("aspect-4/3");
  });

  it("fills the very same tile with a placeholder while loading", () => {
    const { rerender } = render(<AppTile title="Wetter">inhalt</AppTile>);
    const loaded = tileOf("Wetter")?.className;

    rerender(
      <AppTile title="Wetter" loading>
        inhalt
      </AppTile>,
    );

    const tile = tileOf("Wetter");
    expect(tile?.className).toBe(loaded);
    expect(tile?.getAttribute("aria-busy")).toBe("true");
    expect(tile?.textContent).toBe("");
    expect(tile?.querySelector("[data-slot='skeleton']")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("is not there Offline", () => {
    vi.stubGlobal("navigator", { onLine: false });
    const { container } = render(<AppTile title="Wetter">inhalt</AppTile>);

    expect(container.textContent).toBe("");
  });
});
