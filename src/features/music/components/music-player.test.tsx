// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { MusicPlayer } from "@/features/music/components/music-player";
import type { Caption, Video } from "@/features/music/types/video";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const { shaka } = vi.hoisted(() => {
  const preloads: { destroy: ReturnType<typeof vi.fn<() => Promise<void>>> }[] = [];
  const player = {
    attach: vi.fn<() => Promise<void>>(() => Promise.resolve()),
    load: vi.fn<(url: unknown, start?: number) => Promise<void>>(() => Promise.resolve()),
    // A new preload each time, kept in `preloads` so a test can tell them apart
    preload: vi.fn<(url: string, start: number) => Promise<{ destroy: () => Promise<void> }>>(
      () => {
        const preload = { destroy: vi.fn<() => Promise<void>>(() => Promise.resolve()) };
        preloads.push(preload);
        return Promise.resolve(preload);
      },
    ),
    addTextTrackAsync: vi.fn<(...args: unknown[]) => Promise<void>>(() => Promise.resolve()),
    configure: vi.fn<(key: string, value: unknown) => void>(),
    retryStreaming: vi.fn<(delaySeconds?: number) => boolean>(() => true),
  };
  const localization = { changeLocale: vi.fn<(locales: string[]) => void>() };
  const ui = {
    getControls: () => ({ getLocalization: () => localization }),
    configure: vi.fn<(key: string, value: unknown) => void>(),
    destroy: vi.fn<() => Promise<void>>(() => Promise.resolve()),
  };
  const created = vi.fn<() => void>();
  const installAll = vi.fn<() => void>();
  // shaka's classes, delegating to the shared fakes; `created` counts the players
  class Player {
    attach = player.attach;
    load = player.load;
    preload = player.preload;
    addTextTrackAsync = player.addTextTrackAsync;
    configure = player.configure;
    retryStreaming = player.retryStreaming;
    constructor() {
      created();
    }
  }
  class Overlay {
    getControls = ui.getControls;
    configure = ui.configure;
    destroy = ui.destroy;
  }
  return { shaka: { player, preloads, localization, ui, created, installAll, Player, Overlay } };
});
vi.mock("shaka-player/dist/controls.css", () => ({}));
vi.mock("shaka-player/dist/shaka-player.ui", () => ({
  default: {
    polyfill: { installAll: shaka.installAll },
    Player: shaka.Player,
    ui: { Overlay: shaka.Overlay },
  },
}));

// No Local Copy, unless a test says otherwise
const { playableCopy, keptProgress, keepProgress } = vi.hoisted(() => ({
  playableCopy:
    vi.fn<(videoId: string, audioOnly: boolean) => Promise<{ file: File; type: string } | null>>(),
  keptProgress: vi.fn<() => Promise<{ position: number; duration: number } | null>>(),
  keepProgress: vi.fn<(videoId: string, body: unknown) => Promise<void>>(),
}));
// Which video plays from its Local Copy, as the store notes it
const marked = vi.hoisted(() => ({ videoId: null as string | null }));
vi.mock("@/features/music/api/local-copy-store", () => ({ playableCopy }));
vi.mock("@/features/music/api/kept-list-store", () => ({
  markPlaying: (videoId: string | null) => {
    marked.videoId = videoId;
  },
  playingCopy: () => marked.videoId,
}));
vi.mock("@/features/music/api/kept-progress", () => ({ keptProgress, keepProgress }));

// The saved Progress: none, unless a test says otherwise
const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(Response.json(null)));
vi.stubGlobal("fetch", fetchMock);

const ID = "dQw4w9WgXcQ";

const meta = (captions: Caption[] = []): Video => ({
  videoId: ID,
  title: "Never Gonna Give You Up",
  description: "",
  author: "Rick Astley",
  authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
  authorThumbnail: null,
  lengthSeconds: 212,
  published: 0,
  viewCount: 0,
  captions,
});

const CAPTIONS = [
  { label: "English", languageCode: "en" },
  { label: "Deutsch (automatisch erzeugt)", languageCode: "de" },
];

// jsdom plays nothing
const play = vi.fn<() => Promise<void>>(() => Promise.resolve());
HTMLMediaElement.prototype.play = play;

beforeEach(() => {
  playableCopy.mockResolvedValue(null);
  keptProgress.mockResolvedValue(null);
  keepProgress.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  shaka.preloads.length = 0;
});

describe("MusicPlayer", () => {
  it("plays the proxied manifest in the user's language, with every caption", async () => {
    render(<MusicPlayer videoId={ID} video={meta(CAPTIONS)} segments={[]} />, {
      wrapper: IntlWrapper,
    });

    await waitFor(() => {
      expect(shaka.player.addTextTrackAsync).toHaveBeenCalledTimes(2);
    });
    expect(shaka.installAll).toHaveBeenCalled();
    expect(shaka.localization.changeLocale).toHaveBeenCalledWith(["de"]);
    // shaka's own Media Session would blank the lock screen's artwork on every next video
    expect(shaka.ui.configure).toHaveBeenCalledWith("mediaSession.enabled", false);
    expect(shaka.player.load).toHaveBeenCalledWith(
      "/api/music/stream/api/manifest/dash/id/dQw4w9WgXcQ",
      0,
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
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });

    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalled();
    });
    expect(document.querySelector("track")?.hasAttribute("src")).toBe(false);
  });
});

describe("MusicPlayer: before the details arrive", () => {
  it("starts the stream before the details arrive, and adds their captions once they do", async () => {
    const { rerender } = render(<MusicPlayer videoId={ID} video={null} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalledWith(
        "/api/music/stream/api/manifest/dash/id/dQw4w9WgXcQ",
        0,
      );
    });
    expect(shaka.player.addTextTrackAsync).not.toHaveBeenCalled();

    rerender(<MusicPlayer videoId={ID} video={meta(CAPTIONS)} segments={[]} />);

    await waitFor(() => {
      expect(shaka.player.addTextTrackAsync).toHaveBeenCalledTimes(2);
    });
    // The details do not restart the stream
    expect(shaka.player.load).toHaveBeenCalledOnce();
  });
  it("holds back a failure until the details are in, as they may say YouTube refuses the video", async () => {
    shaka.player.load.mockRejectedValueOnce(new Error("refused"));
    const { rerender } = render(<MusicPlayer videoId={ID} video={null} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalled();
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole("alert")).toBeNull();

    rerender(<MusicPlayer videoId={ID} video={meta()} segments={[]} />);

    expect(screen.getByRole("alert").textContent).toMatch(/fehlgeschlagen/);
  });
});

describe("MusicPlayer: lifecycle", () => {
  it("tears the player down when the page leaves", async () => {
    const { unmount } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalled();
    });

    unmount();

    expect(shaka.ui.destroy).toHaveBeenCalled();
  });

  it("does not start a player once the page has left", async () => {
    const { unmount } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    unmount();

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(shaka.created).not.toHaveBeenCalled();
  });

  it("keeps playing when a caption track fails", async () => {
    shaka.player.addTextTrackAsync.mockRejectedValueOnce(new Error("bad caption"));

    render(<MusicPlayer videoId={ID} video={meta(CAPTIONS)} segments={[]} />, {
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

    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });

    expect((await screen.findByRole("alert")).textContent).toMatch(/Wiedergabe ist fehlgeschlagen/);
  });

  it("stays quiet about a load a newer one replaced", async () => {
    shaka.player.load.mockRejectedValueOnce(
      Object.assign(new Error("interrupted"), { code: 7000 }),
    );

    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, { wrapper: IntlWrapper });

    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalled();
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("stays quiet about a failure after the page has left", async () => {
    let fail: (error: Error) => void = () => undefined;
    shaka.player.load.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
    const { unmount } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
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

describe("MusicPlayer: loading", () => {
  it("says it loads until the video is in, and lets each new video start by itself", async () => {
    const onLoading = vi.fn<(loading: boolean) => void>();
    const { container, rerender } = render(
      <MusicPlayer videoId={ID} video={meta()} segments={[]} onLoading={onLoading} />,
      { wrapper: IntlWrapper },
    );
    expect(onLoading).toHaveBeenLastCalledWith(true);
    await waitFor(() => {
      expect(onLoading).toHaveBeenLastCalledWith(false);
    });

    // Paused during the load before: the next video starts by itself all the same
    const element = container.querySelector("video") as HTMLVideoElement;
    element.autoplay = false;
    rerender(<MusicPlayer videoId="other-id" video={null} segments={[]} onLoading={onLoading} />);

    expect(onLoading).toHaveBeenLastCalledWith(true);
    await waitFor(() => {
      expect(element.autoplay).toBe(true);
    });
  });

  it("starts the video once in, when pausing and playing during the load left it paused", async () => {
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, { wrapper: IntlWrapper });

    await waitFor(() => {
      expect(play).toHaveBeenCalledOnce();
    });
  });

  it("stays quiet when the phone refuses to start it", async () => {
    play.mockRejectedValueOnce(new Error("NotAllowedError"));
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, { wrapper: IntlWrapper });

    await waitFor(() => {
      expect(play).toHaveBeenCalledOnce();
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("MusicPlayer: loading, failures", () => {
  it("says it loads again when a video that failed is tried again", async () => {
    shaka.player.load.mockRejectedValueOnce(new Error("shaka error 1001"));
    const onLoading = vi.fn<(loading: boolean) => void>();
    const player = (videoId: string) => (
      <MusicPlayer videoId={videoId} video={null} segments={[]} onLoading={onLoading} />
    );
    const { rerender } = render(player(ID), { wrapper: IntlWrapper });
    await waitFor(() => {
      expect(onLoading).toHaveBeenLastCalledWith(false);
    });
    rerender(player("other-id"));
    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(onLoading).toHaveBeenLastCalledWith(false);
    });

    shaka.player.load.mockReturnValueOnce(new Promise(() => undefined));
    rerender(player(ID));

    expect(onLoading).toHaveBeenLastCalledWith(true);
  });

  it("stops saying it loads when the load fails", async () => {
    shaka.player.load.mockRejectedValueOnce(new Error("shaka error 1001"));
    const onLoading = vi.fn<(loading: boolean) => void>();

    render(<MusicPlayer videoId={ID} video={null} segments={[]} onLoading={onLoading} />, {
      wrapper: IntlWrapper,
    });

    await waitFor(() => {
      expect(onLoading).toHaveBeenLastCalledWith(false);
    });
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
  render(<MusicPlayer videoId={ID} video={meta()} segments={[SPONSOR, OUTRO]} />, {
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

const PROGRESS_URL = "/api/music/progress/dQw4w9WgXcQ";
const saves = () =>
  fetchMock.mock.calls
    .filter(([, init]) => init?.method === "PUT")
    .map(([url, init]) => [url, JSON.parse(init?.body as string) as unknown]);
const at = (video: HTMLVideoElement, currentTime: number, duration = 212) => {
  Object.defineProperty(video, "currentTime", { value: currentTime, writable: true });
  Object.defineProperty(video, "duration", { value: duration, configurable: true });
  fireEvent.timeUpdate(video);
};

describe("MusicPlayer: start", () => {
  it("starts every video from the beginning, without asking for its Progress", async () => {
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, { wrapper: IntlWrapper });

    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalledWith(
        "/api/music/stream/api/manifest/dash/id/dQw4w9WgXcQ",
        0,
      );
    });
    expect(fetchMock).not.toHaveBeenCalledWith(PROGRESS_URL, undefined);
  });
});

describe("MusicPlayer: saving Progress", () => {
  it("saves every 15 seconds of playback, on pause and on leaving, with the snapshot", () => {
    const { unmount } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    const video = document.querySelector("video");
    if (!video) throw new Error("no video");

    at(video, 10);
    expect(saves()).toEqual([]);
    at(video, 16);
    fireEvent.pause(video);
    at(video, 20);
    unmount();

    const snapshot = {
      title: "Never Gonna Give You Up",
      author: "Rick Astley",
      authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
      duration: 212,
    };
    expect(saves()).toEqual([
      [PROGRESS_URL, { position: 16, ...snapshot }],
      [PROGRESS_URL, { position: 16, ...snapshot }],
      [PROGRESS_URL, { position: 20, ...snapshot }],
    ]);
  });
});

describe("MusicPlayer: saving Progress, failures", () => {
  it("keeps playing when a save fails", async () => {
    fetchMock.mockImplementation((_url, init) =>
      init?.method === "PUT"
        ? Promise.reject(new TypeError("offline"))
        : Promise.resolve(Response.json(null)),
    );
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, { wrapper: IntlWrapper });
    const video = document.querySelector("video");
    if (!video) throw new Error("no video");

    fireEvent.pause(video);
    at(video, 16);

    await waitFor(() => {
      expect(saves()).toHaveLength(1);
    });
    expect(screen.queryByRole("alert")).toBeNull();
    // Offline it stays with the Local Copy for later
    await waitFor(() => {
      expect(keepProgress).toHaveBeenCalledWith(ID, expect.objectContaining({ position: 16 }));
    });
    fetchMock.mockImplementation(() => Promise.resolve(Response.json(null)));
  });

  it("saves nothing before the video's length is known", () => {
    const { unmount } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    const video = document.querySelector("video");
    if (!video) throw new Error("no video");

    at(video, 30, Number.NaN);
    unmount();

    expect(saves()).toEqual([]);
  });
});

describe("MusicPlayer: sound only", () => {
  it("loads every video without its picture, and offers no switch (ADR 0015)", async () => {
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, { wrapper: IntlWrapper });

    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalledWith(
        "/api/music/stream/api/manifest/dash/id/dQw4w9WgXcQ",
        0,
      );
    });
    expect(shaka.player.configure).toHaveBeenLastCalledWith("manifest.disableVideo", true);
    expect(playableCopy).toHaveBeenCalledWith(ID, true);
    expect(screen.queryByRole("checkbox")).toBeNull();
    // The <video> plays on off screen, out of reach: no picture, no shaka controls
    const video = document.querySelector("video") as HTMLVideoElement;
    expect(video.closest("[inert]")?.className).toContain("sr-only");
  });
});

describe("MusicPlayer: Autoplay", () => {
  it("goes on to the next video in the list when this one ends", () => {
    const onSkip = vi.fn<(step: 1 | -1) => boolean>(() => true);
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} onSkip={onSkip} />, {
      wrapper: IntlWrapper,
    });

    fireEvent.ended(document.querySelector("video") as HTMLVideoElement);

    expect(onSkip).toHaveBeenCalledWith(1);
  });

  it("keeps the lock screen's handlers when the list player hands a new callback", () => {
    const first = vi.fn<(step: 1 | -1) => boolean>(() => true);
    const { rerender } = render(
      <MusicPlayer videoId={ID} video={meta()} segments={[]} onSkip={first} />,
      {
        wrapper: IntlWrapper,
      },
    );
    const later = vi.fn<(step: 1 | -1) => boolean>(() => true);
    rerender(<MusicPlayer videoId={ID} video={meta()} segments={[]} onSkip={later} />);

    fireEvent.ended(document.querySelector("video") as HTMLVideoElement);

    expect(later).toHaveBeenCalledWith(1);
    expect(first).not.toHaveBeenCalled();
  });
});

// A lock screen: the system's media session, recording the player's handlers
const fakeMediaSession = () => {
  const handlers = new Map<string, MediaSessionActionHandler | null>();
  const session = {
    metadata: null as MediaMetadata | null,
    setActionHandler: (action: string, handler: MediaSessionActionHandler | null) => {
      handlers.set(action, handler);
    },
  };
  vi.stubGlobal(
    "MediaMetadata",
    class {
      constructor(public init: MediaMetadataInit) {}
    },
  );
  Object.defineProperty(navigator, "mediaSession", { value: session, configurable: true });
  return { handlers, session };
};

const dropMediaSession = () => {
  Reflect.deleteProperty(navigator, "mediaSession");
  vi.unstubAllGlobals();
  vi.stubGlobal("fetch", fetchMock);
};

describe("MusicPlayer: lock screen", () => {
  afterEach(dropMediaSession);

  it("shows the video on the lock screen with working controls", () => {
    const { handlers, session } = fakeMediaSession();

    const { unmount } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    const video = document.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "currentTime", { value: 30, writable: true });
    const pause = vi.fn<() => void>();
    const play = vi.fn<() => Promise<void>>(() => Promise.resolve());
    video.pause = pause;
    video.play = play;

    expect(session.metadata).toMatchObject({
      init: { title: "Never Gonna Give You Up", artist: "Rick Astley" },
    });
    session.metadata = null;
    fireEvent(video, new Event("playing"));
    expect(session.metadata).toMatchObject({ init: { title: "Never Gonna Give You Up" } });
    handlers.get("seekto")?.({ action: "seekto", seekTime: 100 });
    expect(video.currentTime).toBe(100);
    handlers.get("seekto")?.({ action: "seekto" });
    expect(video.currentTime).toBe(100);
    handlers.get("play")?.({ action: "play" });
    expect(play).toHaveBeenCalled();
    handlers.get("pause")?.({ action: "pause" });
    expect(pause).toHaveBeenCalled();

    unmount();
    expect(session.metadata).toBeNull();
    expect(handlers.get("play")).toBeNull();
  });
});

describe("MusicPlayer: lock screen artwork", () => {
  afterEach(dropMediaSession);

  it("shows the larger thumbnail", () => {
    const { session } = fakeMediaSession();
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    const artwork = () => (session.metadata as unknown as { init: MediaMetadataInit }).init.artwork;

    expect(artwork()).toEqual([
      { src: `/api/music/stream/vi/${ID}/hqdefault.jpg`, sizes: "480x360", type: "image/jpeg" },
    ]);
  });
});

describe("MusicPlayer: lock screen without a list", () => {
  afterEach(dropMediaSession);

  it("offers previous and next, never the 10-second skips, for a single video too", () => {
    const { handlers } = fakeMediaSession();
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, { wrapper: IntlWrapper });
    const video = document.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "currentTime", { value: 30, writable: true });
    // iOS would show the skips in place of next and previous
    expect(handlers.has("seekforward") || handlers.has("seekbackward")).toBe(false);
    handlers.get("previoustrack")?.({ action: "previoustrack" });
    expect(video.currentTime).toBe(0);
    // Before the stream is in its length is unknown, so next leaves it be
    handlers.get("nexttrack")?.({ action: "nexttrack" });
    expect(video.currentTime).toBe(0);
    Object.defineProperty(video, "duration", { value: 200 });
    handlers.get("nexttrack")?.({ action: "nexttrack" });
    expect(video.currentTime).toBe(200);
  });

  it("waits with next and previous until the details say whether it plays from a list", () => {
    const { handlers } = fakeMediaSession();
    render(<MusicPlayer videoId={ID} video={null} segments={[]} />, { wrapper: IntlWrapper });
    const video = document.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "currentTime", { value: 30, writable: true });
    Object.defineProperty(video, "duration", { value: 200 });
    handlers.get("nexttrack")?.({ action: "nexttrack" });
    handlers.get("previoustrack")?.({ action: "previoustrack" });
    expect(video.currentTime).toBe(30);
  });
});

describe("MusicPlayer: lock screen in a list", () => {
  afterEach(dropMediaSession);

  it("plays the next and previous video; at either end it restarts or ends this one", () => {
    const { handlers } = fakeMediaSession();
    const onSkip = vi.fn<(step: 1 | -1) => boolean>((step) => step === 1);
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} onSkip={onSkip} />, {
      wrapper: IntlWrapper,
    });
    const listed = document.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(listed, "currentTime", { value: 30, writable: true });
    handlers.get("nexttrack")?.({ action: "nexttrack" });
    expect(onSkip).toHaveBeenLastCalledWith(1);
    onSkip.mockReturnValueOnce(true);
    handlers.get("previoustrack")?.({ action: "previoustrack" });
    expect(listed.currentTime).toBe(30);
    handlers.get("previoustrack")?.({ action: "previoustrack" });
    expect(onSkip).toHaveBeenLastCalledWith(-1);
    expect(listed.currentTime).toBe(0);
    Object.defineProperty(listed, "duration", { value: 200 });
    onSkip.mockReturnValueOnce(false);
    handlers.get("nexttrack")?.({ action: "nexttrack" });
    expect(listed.currentTime).toBe(200);
  });
});

const NEXT: Video = { ...meta(), videoId: "oHg5SJYRHA0", title: "Together Forever" };
const NEXT_MANIFEST = "/api/music/stream/api/manifest/dash/id/oHg5SJYRHA0";
const loaded = (manifest: string) =>
  waitFor(() => {
    expect(shaka.player.load).toHaveBeenCalledWith(manifest, 0);
  });

describe("MusicPlayer: next video", () => {
  it("plays the next video in the same <video> and player, so a locked iPhone goes on", async () => {
    const { rerender } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await loaded("/api/music/stream/api/manifest/dash/id/dQw4w9WgXcQ");
    const video = document.querySelector("video") as HTMLVideoElement;
    at(video, 30);
    Object.defineProperty(video, "paused", { value: false, configurable: true });
    const pause = vi.fn<() => void>();
    video.pause = pause;

    rerender(<MusicPlayer videoId={NEXT.videoId} video={NEXT} segments={[]} />);

    await loaded(NEXT_MANIFEST);
    expect(document.querySelector("video")).toBe(video);
    expect(shaka.created).toHaveBeenCalledOnce();
    expect(shaka.ui.destroy).not.toHaveBeenCalled();
    // The video before stops at once, and keeps its own Progress
    expect(pause).toHaveBeenCalled();
    expect(saves().at(-1)).toEqual([PROGRESS_URL, expect.objectContaining({ position: 30 })]);
    expect(saves().every(([url]) => url === PROGRESS_URL)).toBe(true);
  });

  it("loads only the last video asked for, when the user skips on quickly", async () => {
    const { rerender } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalled();
    });
    let answer: (copy: null) => void = () => undefined;
    playableCopy.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));

    rerender(<MusicPlayer videoId={NEXT.videoId} video={NEXT} segments={[]} />);
    rerender(<MusicPlayer videoId={ID} video={meta()} segments={[]} />);
    answer(null);

    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalledTimes(2);
    });
    expect(shaka.player.load).not.toHaveBeenCalledWith(NEXT_MANIFEST, 0);
  });
});

describe("MusicPlayer: player failures", () => {
  it("plays the next video after one that failed", async () => {
    shaka.player.load.mockRejectedValueOnce(new Error("shaka error 1001"));
    const { rerender } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await screen.findByRole("alert");

    rerender(<MusicPlayer videoId={NEXT.videoId} video={NEXT} segments={[]} />);

    await loaded(NEXT_MANIFEST);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says so when the player cannot start, for every video after it too", async () => {
    shaka.player.attach.mockRejectedValueOnce(new Error("no MediaSource"));
    const { rerender } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await screen.findByRole("alert");

    rerender(<MusicPlayer videoId={NEXT.videoId} video={NEXT} segments={[]} />);

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(shaka.player.load).not.toHaveBeenCalled();
  });

  it("stays quiet about a player that fails after the page has left", async () => {
    let fail: (error: Error) => void = () => undefined;
    shaka.player.attach.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
    const { unmount } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await waitFor(() => {
      expect(shaka.player.attach).toHaveBeenCalled();
    });

    unmount();
    fail(new Error("aborted"));

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("MusicPlayer: Local Copy", () => {
  it("plays the Local Copy from the phone and says so, and streams once it is gone", async () => {
    const createObjectURL = vi.fn<(file: File) => string>(() => "blob:copy");
    const revokeObjectURL = vi.fn<(url: string) => void>();
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL }));
    const file = new File(["v"], "copy");
    playableCopy.mockResolvedValueOnce({ file, type: "video/mp4" });
    const { rerender } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });

    expect(await screen.findByText("Spielt vom Gerät")).toBeTruthy();
    expect(shaka.player.load).toHaveBeenCalledWith("blob:copy", 0, "video/mp4");
    expect(marked.videoId).toBe(ID);

    playableCopy.mockRejectedValueOnce(new Error("no storage"));
    rerender(<MusicPlayer videoId={NEXT.videoId} video={NEXT} segments={[]} />);

    await waitFor(() => {
      expect(screen.queryByText("Spielt vom Gerät")).toBeNull();
    });
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:copy");
    expect(shaka.player.load).toHaveBeenLastCalledWith(NEXT_MANIFEST, 0);
    expect(marked.videoId).toBeNull();
  });
});

const UP_NEXT = "9bZkp7q19f0";
const manifestOf = (id: string) => `/api/music/stream/api/manifest/dash/id/${id}`;
const preloadOf = (call: number) => {
  const preload = shaka.preloads[call];
  if (!preload) throw new Error(`no preload ${String(call)}`);
  return preload;
};

// The playing video (212 s) loaded up to `end` and playing on, until `check` passes; to its end, Up Next loads ahead
const playedToEnd = (check: () => void, end = 212) => {
  const video = document.querySelector("video") as HTMLVideoElement;
  Object.defineProperty(video, "duration", { configurable: true, value: 212 });
  Object.defineProperty(video, "buffered", {
    configurable: true,
    value: { length: 1, start: () => 0, end: () => end },
  });
  return waitFor(() => {
    fireEvent.timeUpdate(video);
    check();
  });
};

describe("MusicPlayer: Up Next", () => {
  it("loads Up Next ahead once this video is in, and plays that when it comes next", async () => {
    const { rerender } = render(
      <MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={UP_NEXT} />,
      { wrapper: IntlWrapper },
    );
    await playedToEnd(() => {
      expect(shaka.player.preload).toHaveBeenCalledWith(manifestOf(UP_NEXT), 0);
    });
    const preloaded = preloadOf(0);

    rerender(<MusicPlayer videoId={UP_NEXT} video={null} segments={[]} nextVideoId={null} />);

    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenLastCalledWith(preloaded, 0);
    });
    expect(preloaded.destroy).not.toHaveBeenCalled();
  });

  it("drops what it loaded ahead once another video is Up Next", async () => {
    const { rerender } = render(
      <MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={UP_NEXT} />,
      { wrapper: IntlWrapper },
    );
    await playedToEnd(() => {
      expect(shaka.player.preload).toHaveBeenCalledOnce();
    });

    rerender(<MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId="kJQP7kiw5Fk" />);

    await playedToEnd(() => {
      expect(shaka.player.preload).toHaveBeenLastCalledWith(manifestOf("kJQP7kiw5Fk"), 0);
    });
    expect(preloadOf(0).destroy).toHaveBeenCalled();
  });

  it("drops a video loaded ahead that is no longer Up Next once it arrives", async () => {
    const late = { destroy: vi.fn<() => Promise<void>>(() => Promise.resolve()) };
    let arrive: (preload: typeof late) => void = () => undefined;
    shaka.player.preload.mockReturnValueOnce(new Promise((resolve) => (arrive = resolve)));
    const { rerender } = render(
      <MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={UP_NEXT} />,
      { wrapper: IntlWrapper },
    );
    await playedToEnd(() => {
      expect(shaka.player.preload).toHaveBeenCalledOnce();
    });

    rerender(<MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={null} />);
    arrive(late);

    await waitFor(() => {
      expect(late.destroy).toHaveBeenCalled();
    });
  });
});

describe("MusicPlayer: Up Next, a failed preload", () => {
  it("loads the stream as before when what it loaded ahead failed in the background", async () => {
    const { rerender } = render(
      <MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={UP_NEXT} />,
      { wrapper: IntlWrapper },
    );
    await playedToEnd(() => {
      expect(shaka.player.preload).toHaveBeenCalledOnce();
    });
    shaka.player.load.mockRejectedValueOnce(new Error("403 while loading ahead"));

    rerender(<MusicPlayer videoId={UP_NEXT} video={meta()} segments={[]} nextVideoId={null} />);

    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenLastCalledWith(manifestOf(UP_NEXT), 0);
    });
    expect(shaka.player.load).toHaveBeenCalledWith(preloadOf(0), 0);
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("loads the next video as before when loading it ahead failed", async () => {
    playableCopy.mockImplementation((videoId) =>
      videoId === UP_NEXT ? Promise.reject(new Error("no folder")) : Promise.resolve(null),
    );
    shaka.player.preload.mockRejectedValueOnce(new Error("offline"));
    const { rerender } = render(
      <MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={UP_NEXT} />,
      { wrapper: IntlWrapper },
    );
    await playedToEnd(() => {
      expect(shaka.player.preload).toHaveBeenCalledOnce();
    });

    rerender(<MusicPlayer videoId={UP_NEXT} video={null} segments={[]} nextVideoId={null} />);

    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenLastCalledWith(manifestOf(UP_NEXT), 0);
    });
  });
});

describe("MusicPlayer: Up Next, nothing ahead", () => {
  it("loads nothing ahead for Up Next with a Local Copy, or Offline", async () => {
    playableCopy.mockImplementation((videoId) =>
      Promise.resolve(
        videoId === UP_NEXT ? { file: new File([], "a.m4a"), type: "audio/mp4" } : null,
      ),
    );
    const { rerender } = render(
      <MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={UP_NEXT} />,
      { wrapper: IntlWrapper },
    );
    await playedToEnd(() => {
      expect(playableCopy).toHaveBeenCalledWith(UP_NEXT, true);
    });
    const offline = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    rerender(<MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId="kJQP7kiw5Fk" />);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(shaka.player.preload).not.toHaveBeenCalled();
    offline.mockRestore();
  });
});

describe("MusicPlayer: Up Next, the moment it loads ahead", () => {
  it("loads nothing ahead until this video is loaded to its end", async () => {
    const onLoading = vi.fn<(loading: boolean) => void>();
    render(
      <MusicPlayer
        videoId={ID}
        video={meta()}
        segments={[]}
        nextVideoId={UP_NEXT}
        onLoading={onLoading}
      />,
      { wrapper: IntlWrapper },
    );
    // In: from here on the player listens for how far it is loaded
    await waitFor(() => {
      expect(onLoading).toHaveBeenLastCalledWith(false);
    });

    await playedToEnd(() => {
      expect(shaka.player.preload).not.toHaveBeenCalled();
    }, 120);
    await act(() => Promise.resolve());
    expect(shaka.player.preload).not.toHaveBeenCalled();

    await playedToEnd(() => {
      expect(shaka.player.preload).toHaveBeenCalledWith(manifestOf(UP_NEXT), 0);
    });
  });

  it("loads the stream afresh when what it loaded ahead is hours old", async () => {
    const { rerender } = render(
      <MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={UP_NEXT} />,
      { wrapper: IntlWrapper },
    );
    await playedToEnd(() => {
      expect(shaka.player.preload).toHaveBeenCalledOnce();
    });
    const later = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 2 * 60 * 60 * 1000);
    try {
      rerender(<MusicPlayer videoId={UP_NEXT} video={null} segments={[]} nextVideoId={null} />);

      await waitFor(() => {
        expect(shaka.player.load).toHaveBeenLastCalledWith(manifestOf(UP_NEXT), 0);
      });
      expect(preloadOf(0).destroy).toHaveBeenCalled();
    } finally {
      later.mockRestore();
    }
  });
});

// What shaka does once a segment failed every attempt: calls the streaming failureCallback set last
const segmentFails = () => {
  const [, callback] =
    shaka.player.configure.mock.calls.findLast(([key]) => key === "streaming.failureCallback") ??
    [];
  act(() => {
    (callback as (error: Error) => void)(new Error("shaka error 1001"));
  });
};

describe("MusicPlayer: a segment fails", () => {
  it("tries a segment 5 times before shaka gives up, so a deploy does not stop the song", async () => {
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, { wrapper: IntlWrapper });

    await waitFor(() => {
      expect(shaka.player.configure).toHaveBeenCalledWith(
        "streaming.retryParameters.maxAttempts",
        5,
      );
    });
  });

  it("takes the stream up again after 2, 4 and 8 seconds, without a message", async () => {
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, { wrapper: IntlWrapper });
    await loaded("/api/music/stream/api/manifest/dash/id/dQw4w9WgXcQ");

    segmentFails();
    segmentFails();
    segmentFails();

    expect(shaka.player.retryStreaming.mock.calls).toEqual([[2], [4], [8]]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says so when the stream fails a fourth time, instead of going silent", async () => {
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, { wrapper: IntlWrapper });
    await loaded("/api/music/stream/api/manifest/dash/id/dQw4w9WgXcQ");

    for (let failure = 0; failure < 4; failure += 1) segmentFails();

    expect((await screen.findByRole("alert")).textContent).toMatch(/Wiedergabe ist fehlgeschlagen/);
    expect(shaka.player.retryStreaming).toHaveBeenCalledTimes(3);
  });

  it("says so at once when shaka cannot take the stream up again", async () => {
    shaka.player.retryStreaming.mockReturnValueOnce(false);
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, { wrapper: IntlWrapper });
    await loaded("/api/music/stream/api/manifest/dash/id/dQw4w9WgXcQ");

    segmentFails();

    expect((await screen.findByRole("alert")).textContent).toMatch(/Wiedergabe ist fehlgeschlagen/);
  });

  it("counts afresh for the next video", async () => {
    const { rerender } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await loaded("/api/music/stream/api/manifest/dash/id/dQw4w9WgXcQ");
    for (let failure = 0; failure < 3; failure += 1) segmentFails();

    rerender(<MusicPlayer videoId={NEXT.videoId} video={NEXT} segments={[]} />);
    await loaded(NEXT_MANIFEST);
    segmentFails();

    expect(shaka.player.retryStreaming).toHaveBeenLastCalledWith(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
