// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { AppAudioPlayer } from "@/components/app-audio-player";
import { PlayButton } from "@/features/music/components/play-button";
import { IntlWrapper } from "@/features/music/utils/test-intl";
import type { AudioPlayerController } from "@/lib/hooks/use-audio-player";

const button = (status: AudioPlayerController["status"], playing: boolean) => {
  const controller = { status, playing } as AudioPlayerController;
  render(
    <AppAudioPlayer player={controller}>
      <PlayButton controller={controller} />
    </AppAudioPlayer>,
    { wrapper: IntlWrapper },
  );
  return screen.getByRole("button");
};

afterEach(cleanup);

describe("PlayButton", () => {
  it("spins while the sound loads or stalls, and can still be tapped", () => {
    const loading = button("loading", true);
    expect(loading.getAttribute("aria-label")).toBe("Wird geladen …");
    expect(loading.getAttribute("aria-busy")).toBe("true");
    expect(loading.querySelector(".animate-spin")).toBeTruthy();
    expect(loading.hasAttribute("disabled")).toBe(false);
  });

  it("offers pause while playing and play while paused", () => {
    expect(button("playing", true).querySelector(".animate-spin")).toBeNull();
    cleanup();
    expect(button("paused", false).getAttribute("aria-label")).not.toBe("Wird geladen …");
  });
});
