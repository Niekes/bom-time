// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { MusicPlayer } from "@/features/music/components/music-player";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const { shaka } = vi.hoisted(() => {
  const player = {
    attach: vi.fn<() => Promise<void>>(() => Promise.resolve()),
    load: vi.fn<(url: string) => Promise<void>>(() => Promise.resolve()),
    addTextTrackAsync: vi.fn<(...args: unknown[]) => Promise<void>>(() => Promise.resolve()),
  };
  const localization = { changeLocale: vi.fn<(locales: string[]) => void>() };
  const ui = {
    getControls: () => ({ getLocalization: () => localization }),
    destroy: vi.fn<() => Promise<void>>(() => Promise.resolve()),
  };
  const created = vi.fn<() => void>();
  const installAll = vi.fn<() => void>();
  // shaka's classes, delegating to the shared fakes; `created` counts the players
  class Player {
    attach = player.attach;
    load = player.load;
    addTextTrackAsync = player.addTextTrackAsync;
    constructor() {
      created();
    }
  }
  class Overlay {
    getControls = ui.getControls;
    destroy = ui.destroy;
  }
  return { shaka: { player, localization, ui, created, installAll, Player, Overlay } };
});
vi.mock("shaka-player/dist/controls.css", () => ({}));
vi.mock("shaka-player/dist/shaka-player.ui", () => ({
  default: {
    polyfill: { installAll: shaka.installAll },
    Player: shaka.Player,
    ui: { Overlay: shaka.Overlay },
  },
}));

const CAPTIONS = [
  { label: "English", languageCode: "en" },
  { label: "Deutsch (automatisch erzeugt)", languageCode: "de" },
];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("MusicPlayer", () => {
  it("plays the proxied manifest in the user's language, with every caption", async () => {
    render(<MusicPlayer videoId="dQw4w9WgXcQ" captions={CAPTIONS} segments={[]} />, {
      wrapper: IntlWrapper,
    });

    await waitFor(() => {
      expect(shaka.player.addTextTrackAsync).toHaveBeenCalledTimes(2);
    });
    expect(shaka.installAll).toHaveBeenCalled();
    expect(shaka.localization.changeLocale).toHaveBeenCalledWith(["de"]);
    expect(shaka.player.load).toHaveBeenCalledWith(
      "/api/music/stream/api/manifest/dash/id/dQw4w9WgXcQ",
    );
    expect(shaka.player.addTextTrackAsync).toHaveBeenCalledWith(
      "/api/music/stream/companion/api/v1/captions/dQw4w9WgXcQ?label=Deutsch+%28automatisch+erzeugt%29",
      "de",
      "captions",
      "text/vtt",
      undefined,
      "Deutsch (automatisch erzeugt)",
    );
    const tracks = [...document.querySelectorAll("track")];
    expect(
      tracks.map((track) => [track.getAttribute("srclang"), track.getAttribute("label")]),
    ).toEqual([
      ["en", "English"],
      ["de", "Deutsch (automatisch erzeugt)"],
    ]);
  });

  it("leaves the caption track empty when the video has none", async () => {
    render(<MusicPlayer videoId="dQw4w9WgXcQ" captions={[]} segments={[]} />, {
      wrapper: IntlWrapper,
    });

    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalled();
    });
    expect(document.querySelector("track")?.hasAttribute("src")).toBe(false);
  });
});

describe("MusicPlayer: lifecycle", () => {
  it("tears the player down when the page leaves", async () => {
    const { unmount } = render(<MusicPlayer videoId="dQw4w9WgXcQ" captions={[]} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalled();
    });

    unmount();

    expect(shaka.ui.destroy).toHaveBeenCalled();
  });

  it("does not start a player once the page has left", async () => {
    const { unmount } = render(<MusicPlayer videoId="dQw4w9WgXcQ" captions={[]} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    unmount();

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(shaka.created).not.toHaveBeenCalled();
  });

  it("keeps playing when a caption track fails", async () => {
    shaka.player.addTextTrackAsync.mockRejectedValueOnce(new Error("bad caption"));

    render(<MusicPlayer videoId="dQw4w9WgXcQ" captions={CAPTIONS} segments={[]} />, {
      wrapper: IntlWrapper,
    });

    await waitFor(() => {
      expect(shaka.player.addTextTrackAsync).toHaveBeenCalledTimes(2);
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("MusicPlayer: failures", () => {
  it("says so when playback fails", async () => {
    shaka.player.load.mockRejectedValueOnce(new Error("shaka error 1001"));

    render(<MusicPlayer videoId="dQw4w9WgXcQ" captions={[]} segments={[]} />, {
      wrapper: IntlWrapper,
    });

    expect((await screen.findByRole("alert")).textContent).toMatch(/Wiedergabe ist fehlgeschlagen/);
  });

  it("stays quiet about a failure after the page has left", async () => {
    let fail: (error: Error) => void = () => undefined;
    shaka.player.load.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
    const { unmount } = render(<MusicPlayer videoId="dQw4w9WgXcQ" captions={[]} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalled();
    });

    unmount();
    fail(new Error("aborted"));

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

const SPONSOR = { id: "a", category: "sponsor", start: 1, end: 26 } as const;

// jsdom does not play media, so the test sets the playback position itself
const playAt = (video: HTMLVideoElement, time: number) => {
  video.currentTime = time;
  fireEvent.timeUpdate(video);
};

const OUTRO = { id: "b", category: "outro", start: 100, end: 120 } as const;

const renderWithSegments = () => {
  render(<MusicPlayer videoId="dQw4w9WgXcQ" captions={[]} segments={[SPONSOR, OUTRO]} />, {
    wrapper: IntlWrapper,
  });
  const video = document.querySelector("video");
  if (!video) throw new Error("no video");
  Object.defineProperty(video, "currentTime", { value: 0, writable: true });
  return video;
};
const jumpBackButton = () => screen.getByRole("button", { name: "Zurückspringen" });

describe("MusicPlayer: skip segments", () => {
  it("skips a segment, says so, and jumps back to watch it after all", async () => {
    const video = renderWithSegments();

    playAt(video, 5);

    expect(video.currentTime).toBe(26);
    expect((await screen.findByRole("status")).textContent).toMatch(/Sponsor übersprungen/);

    fireEvent.click(jumpBackButton());
    playAt(video, 5);

    expect(video.currentTime).toBe(5);
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("MusicPlayer: skip notice timing", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("hides the notice after a few seconds, but not while focus is on it", async () => {
    vi.useFakeTimers();
    const video = renderWithSegments();
    playAt(video, 5);

    jumpBackButton().focus();
    await act(() => vi.advanceTimersByTimeAsync(6000));
    expect(screen.getByRole("status")).toBeTruthy();

    jumpBackButton().blur();
    await act(() => vi.advanceTimersByTimeAsync(6000));

    expect(screen.queryByRole("status")).toBeNull();
  });

  it("still hides later notices after a keyboard jump back", async () => {
    vi.useFakeTimers();
    const video = renderWithSegments();
    playAt(video, 5);
    jumpBackButton().focus();
    fireEvent.click(jumpBackButton());

    playAt(video, 105);
    expect(screen.getByRole("status").textContent).toMatch(/Outro übersprungen/);
    await act(() => vi.advanceTimersByTimeAsync(6000));

    expect(screen.queryByRole("status")).toBeNull();
  });
});
