// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { MusicPlayer } from "@/features/music/components/music-player";
import type { Caption, Video } from "@/features/music/types/video";
import { audioOnlyChoice } from "@/features/music/utils/audio-only";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const { shaka } = vi.hoisted(() => {
  const player = {
    attach: vi.fn<() => Promise<void>>(() => Promise.resolve()),
    load: vi.fn<(url: string) => Promise<void>>(() => Promise.resolve()),
    addTextTrackAsync: vi.fn<(...args: unknown[]) => Promise<void>>(() => Promise.resolve()),
    configure: vi.fn<(key: string, value: unknown) => void>(),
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
    addTextTrackAsync = player.addTextTrackAsync;
    configure = player.configure;
    constructor() {
      created();
    }
  }
  class Overlay {
    getControls = ui.getControls;
    configure = ui.configure;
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

// No Local Copy, unless a test says otherwise
const { playableCopy } = vi.hoisted(() => ({
  playableCopy: vi.fn<() => Promise<{ file: File; type: string } | null>>(),
}));
vi.mock("@/features/music/api/local-copy-store", () => ({ playableCopy }));

// The saved Progress: none, unless a test says otherwise
const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(Response.json(null)));
vi.stubGlobal("fetch", fetchMock);

const meta = (captions: Caption[] = []): Video => ({
  videoId: "dQw4w9WgXcQ",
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

beforeEach(() => {
  playableCopy.mockResolvedValue(null);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  audioOnlyChoice.on = false;
});

describe("MusicPlayer", () => {
  it("plays the proxied manifest in the user's language, with every caption", async () => {
    render(<MusicPlayer video={meta(CAPTIONS)} segments={[]} />, {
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
    render(<MusicPlayer video={meta()} segments={[]} />, {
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
    const { unmount } = render(<MusicPlayer video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalled();
    });

    unmount();

    expect(shaka.ui.destroy).toHaveBeenCalled();
  });

  it("does not start a player once the page has left", async () => {
    const { unmount } = render(<MusicPlayer video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    unmount();

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(shaka.created).not.toHaveBeenCalled();
  });

  it("keeps playing when a caption track fails", async () => {
    shaka.player.addTextTrackAsync.mockRejectedValueOnce(new Error("bad caption"));

    render(<MusicPlayer video={meta(CAPTIONS)} segments={[]} />, {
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

    render(<MusicPlayer video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });

    expect((await screen.findByRole("alert")).textContent).toMatch(/Wiedergabe ist fehlgeschlagen/);
  });

  it("stays quiet about a failure after the page has left", async () => {
    let fail: (error: Error) => void = () => undefined;
    shaka.player.load.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
    const { unmount } = render(<MusicPlayer video={meta()} segments={[]} />, {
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
  render(<MusicPlayer video={meta()} segments={[SPONSOR, OUTRO]} />, {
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

describe("MusicPlayer: resume", () => {
  it("resumes at the saved position", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ position: 61, duration: 212 }));

    render(<MusicPlayer video={meta()} segments={[]} />, { wrapper: IntlWrapper });

    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalledWith(
        "/api/music/stream/api/manifest/dash/id/dQw4w9WgXcQ",
        61,
      );
    });
    expect(fetchMock).toHaveBeenCalledWith(PROGRESS_URL, undefined);
  });

  it("starts at 0 when the saved position cannot be loaded", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));

    render(<MusicPlayer video={meta()} segments={[]} />, { wrapper: IntlWrapper });

    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalledWith(expect.any(String), 0);
    });
  });

  it("starts over once the video was watched", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ position: 205, duration: 212 }));

    render(<MusicPlayer video={meta()} segments={[]} />, { wrapper: IntlWrapper });

    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalledWith(expect.any(String), 0);
    });
  });
});

describe("MusicPlayer: saving Progress", () => {
  it("saves every 15 seconds of playback, on pause and on leaving, with the snapshot", () => {
    const { unmount } = render(<MusicPlayer video={meta()} segments={[]} />, {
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
    render(<MusicPlayer video={meta()} segments={[]} />, { wrapper: IntlWrapper });
    const video = document.querySelector("video");
    if (!video) throw new Error("no video");

    fireEvent.pause(video);
    at(video, 16);

    await waitFor(() => {
      expect(saves()).toHaveLength(1);
    });
    expect(screen.queryByRole("alert")).toBeNull();
    fetchMock.mockImplementation(() => Promise.resolve(Response.json(null)));
  });

  it("saves nothing before the video's length is known", () => {
    const { unmount } = render(<MusicPlayer video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    const video = document.querySelector("video");
    if (!video) throw new Error("no video");

    at(video, 30, Number.NaN);
    unmount();

    expect(saves()).toEqual([]);
  });
});

describe("MusicPlayer: Audio-only mode", () => {
  const MANIFEST = "/api/music/stream/api/manifest/dash/id/dQw4w9WgXcQ";

  it("switches to audio at the current position, and back to video", async () => {
    render(<MusicPlayer video={meta()} segments={[]} />, { wrapper: IntlWrapper });
    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalledWith(MANIFEST, 0);
    });
    const video = document.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "currentTime", { value: 42, writable: true });
    Object.defineProperty(video, "paused", { value: false, configurable: true });
    const toggle = screen.getByRole("checkbox", { name: "Nur Audio" });

    fireEvent.click(toggle);

    expect(shaka.player.configure).toHaveBeenLastCalledWith("manifest.disableVideo", true);
    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenLastCalledWith(MANIFEST, 42);
    });

    video.currentTime = 50;
    fireEvent.click(toggle);

    expect(shaka.player.configure).toHaveBeenLastCalledWith("manifest.disableVideo", false);
    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenLastCalledWith(MANIFEST, 50);
    });
  });

  it("waits for the player before switching, and says so when the reload fails", async () => {
    render(<MusicPlayer video={meta()} segments={[]} />, { wrapper: IntlWrapper });
    const toggle = screen.getByRole<HTMLInputElement>("checkbox", { name: "Nur Audio" });

    fireEvent.click(toggle);
    expect(toggle.checked).toBe(false);

    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalled();
    });
    shaka.player.load.mockRejectedValueOnce(new Error("gone"));
    fireEvent.click(toggle);

    expect((await screen.findByRole("alert")).textContent).toMatch(/fehlgeschlagen/);
  });
});

describe("MusicPlayer: Autoplay", () => {
  it("goes on to the next video in the list when this one ends", () => {
    const onSkip = vi.fn<(step: 1 | -1) => boolean>(() => true);
    render(<MusicPlayer video={meta()} segments={[]} onSkip={onSkip} />, { wrapper: IntlWrapper });

    fireEvent.ended(document.querySelector("video") as HTMLVideoElement);

    expect(onSkip).toHaveBeenCalledWith(1);
  });

  it("keeps the lock screen's handlers when the list player hands a new callback", () => {
    const first = vi.fn<(step: 1 | -1) => boolean>(() => true);
    const { rerender } = render(<MusicPlayer video={meta()} segments={[]} onSkip={first} />, {
      wrapper: IntlWrapper,
    });
    const later = vi.fn<(step: 1 | -1) => boolean>(() => true);
    rerender(<MusicPlayer video={meta()} segments={[]} onSkip={later} />);

    fireEvent.ended(document.querySelector("video") as HTMLVideoElement);

    expect(later).toHaveBeenCalledWith(1);
    expect(first).not.toHaveBeenCalled();
  });

  it("keeps Audio-only mode on for the next video, switched before it loads", async () => {
    const { unmount } = render(<MusicPlayer video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalled();
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Nur Audio" }));
    unmount();
    shaka.player.configure.mockClear();

    render(<MusicPlayer video={meta()} segments={[]} />, { wrapper: IntlWrapper });

    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "Nur Audio" }).checked).toBe(
      true,
    );
    await waitFor(() => {
      expect(shaka.player.configure).toHaveBeenCalledWith("manifest.disableVideo", true);
    });
  });
});

describe("MusicPlayer: Audio-only mode, edge cases", () => {
  it("keeps a paused video paused, and ignores a load a quick second switch replaced", async () => {
    render(<MusicPlayer video={meta()} segments={[]} />, { wrapper: IntlWrapper });
    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalled();
    });
    const video = document.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "paused", { value: true, configurable: true });
    const pause = vi.fn<() => void>();
    video.pause = pause;
    const toggle = screen.getByRole("checkbox", { name: "Nur Audio" });

    fireEvent.click(toggle);
    await waitFor(() => {
      expect(pause).toHaveBeenCalled();
    });

    shaka.player.load.mockRejectedValueOnce(
      Object.assign(new Error("interrupted"), { code: 7000 }),
    );
    fireEvent.click(toggle);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole("alert")).toBeNull();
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

describe("MusicPlayer: lock screen", () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, "mediaSession");
    vi.unstubAllGlobals();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("shows the video on the lock screen with working controls", () => {
    const { handlers, session } = fakeMediaSession();

    const { unmount } = render(<MusicPlayer video={meta()} segments={[]} />, {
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
    handlers.get("seekforward")?.({ action: "seekforward" });
    expect(video.currentTime).toBe(40);
    handlers.get("seekbackward")?.({ action: "seekbackward", seekOffset: 50 });
    expect(video.currentTime).toBe(0);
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

describe("MusicPlayer: lock screen in a list", () => {
  it("drops the 10-second skips when playing from a list, so iOS shows next and previous", () => {
    const { handlers } = fakeMediaSession();
    render(<MusicPlayer video={meta()} segments={[]} onSkip={() => true} />, {
      wrapper: IntlWrapper,
    });
    expect(handlers.has("seekforward") || handlers.has("seekbackward")).toBe(false);
  });

  it("adds next and previous when playing from a list; previous on the first video restarts it", () => {
    const { handlers } = fakeMediaSession();
    const onSkip = vi.fn<(step: 1 | -1) => boolean>((step) => step === 1);
    render(<MusicPlayer video={meta()} segments={[]} onSkip={onSkip} />, { wrapper: IntlWrapper });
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
    const { rerender } = render(<MusicPlayer video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await loaded("/api/music/stream/api/manifest/dash/id/dQw4w9WgXcQ");
    const video = document.querySelector("video") as HTMLVideoElement;
    at(video, 30);
    Object.defineProperty(video, "paused", { value: false, configurable: true });
    const pause = vi.fn<() => void>();
    video.pause = pause;

    rerender(<MusicPlayer video={NEXT} segments={[]} />);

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
    const { rerender } = render(<MusicPlayer video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalled();
    });
    let answer: (response: Response) => void = () => undefined;
    fetchMock.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));

    rerender(<MusicPlayer video={NEXT} segments={[]} />);
    rerender(<MusicPlayer video={meta()} segments={[]} />);
    answer(Response.json(null));

    await waitFor(() => {
      expect(shaka.player.load).toHaveBeenCalledTimes(2);
    });
    expect(shaka.player.load).not.toHaveBeenCalledWith(NEXT_MANIFEST, 0);
  });
});

describe("MusicPlayer: player failures", () => {
  it("plays the next video after one that failed", async () => {
    shaka.player.load.mockRejectedValueOnce(new Error("shaka error 1001"));
    const { rerender } = render(<MusicPlayer video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await screen.findByRole("alert");

    rerender(<MusicPlayer video={NEXT} segments={[]} />);

    await loaded(NEXT_MANIFEST);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says so when the player cannot start, for every video after it too", async () => {
    shaka.player.attach.mockRejectedValueOnce(new Error("no MediaSource"));
    const { rerender } = render(<MusicPlayer video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await screen.findByRole("alert");

    rerender(<MusicPlayer video={NEXT} segments={[]} />);

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(shaka.player.load).not.toHaveBeenCalled();
  });

  it("stays quiet about a player that fails after the page has left", async () => {
    let fail: (error: Error) => void = () => undefined;
    shaka.player.attach.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
    const { unmount } = render(<MusicPlayer video={meta()} segments={[]} />, {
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
    render(<MusicPlayer video={meta()} segments={[]} />, { wrapper: IntlWrapper });

    expect(await screen.findByText("Spielt vom Gerät")).toBeTruthy();
    expect(shaka.player.load).toHaveBeenCalledWith("blob:copy", 0, "video/mp4");
    expect(playableCopy).toHaveBeenCalledWith("dQw4w9WgXcQ", false);

    playableCopy.mockRejectedValueOnce(new Error("no storage"));
    fireEvent.click(screen.getByRole("checkbox", { name: "Nur Audio" }));

    await waitFor(() => {
      expect(screen.queryByText("Spielt vom Gerät")).toBeNull();
    });
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:copy");
    expect(shaka.player.load).toHaveBeenLastCalledWith(
      "/api/music/stream/api/manifest/dash/id/dQw4w9WgXcQ",
      0,
    );
  });
});
