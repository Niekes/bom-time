// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { WatchPanel } from "@/features/music/components/watch-panel";

const { actions, replace } = vi.hoisted(() => ({
  actions: { play: vi.fn<(...args: unknown[]) => void>(), open: false },
  replace: vi.fn<(url: string) => void>(),
}));
vi.mock("@/features/music/components/playing", () => ({ usePlaying: () => actions }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

describe("WatchPanel", () => {
  it("opens the video as Playing, and goes to the Feed once the full view closes", () => {
    const { rerender } = render(<WatchPanel videoId="dQw4w9WgXcQ" list="WL" />);
    expect(actions.play).toHaveBeenCalledWith("dQw4w9WgXcQ", "WL", true);
    // Not before the view was open: it opens only once the video has been asked for
    expect(replace).not.toHaveBeenCalled();

    actions.open = true;
    rerender(<WatchPanel videoId="dQw4w9WgXcQ" list="WL" />);
    actions.open = false;
    rerender(<WatchPanel videoId="dQw4w9WgXcQ" list="WL" />);

    expect(replace).toHaveBeenCalledWith("/music");
  });
});
