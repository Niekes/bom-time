// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { PreloadPlayer } from "@/features/music/components/preload-player";

const { loadShaka } = vi.hoisted(() => ({
  loadShaka: vi.fn<() => Promise<unknown>>(() => Promise.reject(new Error("offline"))),
}));
vi.mock("@/features/music/utils/shaka", () => ({ loadShaka }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  loadShaka.mockClear();
});

describe("PreloadPlayer", () => {
  it("downloads the player a moment after a Music page opens, and shrugs off a failure", () => {
    vi.useFakeTimers();
    render(<PreloadPlayer />);

    expect(loadShaka).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2000);
    expect(loadShaka).toHaveBeenCalledOnce();
  });

  it("downloads nothing when the page is left first", () => {
    vi.useFakeTimers();
    const { unmount } = render(<PreloadPlayer />);

    unmount();
    vi.advanceTimersByTime(2000);
    expect(loadShaka).not.toHaveBeenCalled();
  });
});
