// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

// The phone's "reduce motion" setting, as motion reads it
const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock("motion/react", async (original) => ({
  ...(await original<typeof import("motion/react")>()),
  useReducedMotion: () => motion.reduced,
}));

const { AppPlayingIcon } = await import("@/components/app-playing-icon");

const moving = (playing: boolean) =>
  render(<AppPlayingIcon playing={playing} />)
    .container.querySelector("[data-moving]")
    ?.getAttribute("data-moving");

describe("AppPlayingIcon", () => {
  afterEach(() => {
    motion.reduced = false;
  });

  it("stands still while the sound plays when the phone asks for less motion", () => {
    motion.reduced = true;

    expect(moving(true)).toBe("false");
  });
});
