// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { MusicPlayer } from "@/features/music/components/music-player";
import type { Video } from "@/features/music/types/video";
import { IntlWrapper } from "@/features/music/utils/test-intl";
import { bytesOf, SONG_LENGTH, soundFile } from "@/features/music/utils/test-sound-file";

// Each video's whole sound, as the stream route would send it (ADR 0028); a test may hold one back
const { fetchWholeSound } = vi.hoisted(() => ({
  fetchWholeSound: vi.fn<(videoId: string, signal: AbortSignal) => Promise<Blob | null>>(),
}));
vi.mock("@/features/music/api/whole-sound", () => ({ fetchWholeSound }));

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

// A video's whole sound, and the object URL jsdom lacks: named after the video, "copy" for a Local Copy
const names = new WeakMap<Blob, string>();
const soundOf = (videoId: string) => {
  const sound = new Blob([videoId], { type: "audio/mp4" });
  names.set(sound, videoId);
  return sound;
};
const createObjectURL = vi.fn<(file: Blob) => string>(
  (file) => `blob:${names.get(file) ?? "copy"}`,
);
const revokeObjectURL = vi.fn<(url: string) => void>();
// Assigned, not stubbed: the lock screen tests unstub every global
Object.assign(URL, { createObjectURL, revokeObjectURL });

const ID = "dQw4w9WgXcQ";

const meta = (): Video => ({
  videoId: ID,
  title: "Never Gonna Give You Up",
  description: "",
  author: "Rick Astley",
  authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
  authorThumbnail: null,
  lengthSeconds: 212,
  published: 0,
  viewCount: 0,
});

// jsdom plays nothing
const play = vi.fn<() => Promise<void>>(() => Promise.resolve());
HTMLMediaElement.prototype.play = play;
HTMLMediaElement.prototype.load = vi.fn<() => void>();

const element = () => document.querySelector("video") as HTMLVideoElement;
// The video whose whole sound the <video> plays, once it does
const playing = (videoId: string) =>
  waitFor(() => {
    expect(element().src).toBe(`blob:${videoId}`);
  });
// The signal the last load of a video's sound was given
const signalOf = (videoId: string) =>
  fetchWholeSound.mock.calls.findLast(([id]) => id === videoId)?.[1];
const pause = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  playableCopy.mockResolvedValue(null);
  fetchWholeSound.mockImplementation((videoId) => Promise.resolve(soundOf(videoId)));
  keptProgress.mockResolvedValue(null);
  keepProgress.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("MusicPlayer", () => {
  it("plays the video's whole sound in the lasting <video>", async () => {
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, { wrapper: IntlWrapper });

    await playing(ID);
    expect(fetchWholeSound).toHaveBeenCalledWith(ID, expect.any(AbortSignal));
    expect(playableCopy).toHaveBeenCalledWith(ID, true);
  });
});

describe("MusicPlayer: before the details arrive", () => {
  it("loads the sound before the details arrive, and not again once they do", async () => {
    const { rerender } = render(<MusicPlayer videoId={ID} video={null} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await playing(ID);

    rerender(<MusicPlayer videoId={ID} video={meta()} segments={[]} />);
    await pause();

    expect(fetchWholeSound).toHaveBeenCalledOnce();
  });

  it("holds back a failure until the details are in, as they may say YouTube refuses the video", async () => {
    fetchWholeSound.mockRejectedValueOnce(new Error("refused"));
    const { rerender } = render(<MusicPlayer videoId={ID} video={null} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await waitFor(() => {
      expect(fetchWholeSound).toHaveBeenCalled();
    });
    await pause();
    expect(screen.queryByRole("alert")).toBeNull();

    rerender(<MusicPlayer videoId={ID} video={meta()} segments={[]} />);

    expect(screen.getByRole("alert").textContent).toMatch(/fehlgeschlagen/);
  });
});

describe("MusicPlayer: lifecycle", () => {
  it("lets go of the sound once the page leaves", async () => {
    const { unmount } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await playing(ID);

    unmount();

    expect(revokeObjectURL).toHaveBeenCalledWith(`blob:${ID}`);
  });

  it("stops loading the sound once the page has left", async () => {
    fetchWholeSound.mockReturnValueOnce(new Promise(() => undefined));
    const { unmount } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await waitFor(() => {
      expect(fetchWholeSound).toHaveBeenCalled();
    });

    unmount();

    expect(signalOf(ID)?.aborted).toBe(true);
  });
});

describe("MusicPlayer: failures", () => {
  it("says so when the sound cannot be loaded", async () => {
    fetchWholeSound.mockRejectedValueOnce(new Error("The sound stalled"));

    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, { wrapper: IntlWrapper });

    expect((await screen.findByRole("alert")).textContent).toMatch(/Wiedergabe ist fehlgeschlagen/);
  });

  it("says so for a video without sound", async () => {
    fetchWholeSound.mockResolvedValueOnce(null);

    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, { wrapper: IntlWrapper });

    expect((await screen.findByRole("alert")).textContent).toMatch(/Wiedergabe ist fehlgeschlagen/);
  });
});

describe("MusicPlayer: failures while playing", () => {
  it("says so when the phone cannot play the file", async () => {
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, { wrapper: IntlWrapper });
    await playing(ID);

    fireEvent.error(element());

    expect((await screen.findByRole("alert")).textContent).toMatch(/Wiedergabe ist fehlgeschlagen/);
  });

  it("stays quiet about a failure after the page has left", async () => {
    let fail: (error: Error) => void = () => undefined;
    fetchWholeSound.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
    const { unmount } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await waitFor(() => {
      expect(fetchWholeSound).toHaveBeenCalled();
    });

    unmount();
    fail(new Error("aborted"));

    await pause();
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
});

describe("MusicPlayer: loading, refused", () => {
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
    fetchWholeSound.mockRejectedValueOnce(new Error("The sound stalled"));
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
      expect(fetchWholeSound).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(onLoading).toHaveBeenLastCalledWith(false);
    });

    fetchWholeSound.mockReturnValueOnce(new Promise(() => undefined));
    rerender(player(ID));

    expect(onLoading).toHaveBeenLastCalledWith(true);
  });
});

describe("MusicPlayer: loading, a failed load", () => {
  it("stops saying it loads when the load fails", async () => {
    fetchWholeSound.mockRejectedValueOnce(new Error("The sound stalled"));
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

    await playing(ID);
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
  it("plays off screen, out of reach, and offers no switch (ADR 0015)", async () => {
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, { wrapper: IntlWrapper });

    await playing(ID);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(element().closest("[inert]")?.className).toContain("sr-only");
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

describe("MusicPlayer: next video", () => {
  it("plays the next video in the same <video>, so a locked iPhone goes on", async () => {
    const { rerender } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await playing(ID);
    const video = element();
    at(video, 30);
    Object.defineProperty(video, "paused", { value: false, configurable: true });
    const stop = vi.fn<() => void>();
    video.pause = stop;

    rerender(<MusicPlayer videoId={NEXT.videoId} video={NEXT} segments={[]} />);

    await playing(NEXT.videoId);
    expect(element()).toBe(video);
    // The video before stops at once, lets go of its sound, and keeps its own Progress
    expect(stop).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith(`blob:${ID}`);
    expect(saves().at(-1)).toEqual([PROGRESS_URL, expect.objectContaining({ position: 30 })]);
    expect(saves().every(([url]) => url === PROGRESS_URL)).toBe(true);
  });

  it("loads only the last video asked for, when the user skips on quickly", async () => {
    const { rerender } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await playing(ID);
    let answer: (copy: null) => void = () => undefined;
    playableCopy.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));

    rerender(<MusicPlayer videoId={NEXT.videoId} video={NEXT} segments={[]} />);
    rerender(<MusicPlayer videoId={ID} video={meta()} segments={[]} />);
    answer(null);

    await waitFor(() => {
      expect(fetchWholeSound).toHaveBeenCalledTimes(2);
    });
    expect(fetchWholeSound).not.toHaveBeenCalledWith(NEXT.videoId, expect.anything());
  });
});

describe("MusicPlayer: next video, skipped past", () => {
  it("stops loading a video the user skipped past", async () => {
    fetchWholeSound.mockReturnValueOnce(new Promise(() => undefined));
    const { rerender } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await waitFor(() => {
      expect(fetchWholeSound).toHaveBeenCalled();
    });

    rerender(<MusicPlayer videoId={NEXT.videoId} video={NEXT} segments={[]} />);

    await playing(NEXT.videoId);
    expect(signalOf(ID)?.aborted).toBe(true);
  });
});

describe("MusicPlayer: next video, the one before", () => {
  it("lets go of the video before as soon as the next one loads, so play cannot resume it", async () => {
    const { rerender } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await playing(ID);
    fetchWholeSound.mockReturnValueOnce(new Promise(() => undefined));

    rerender(<MusicPlayer videoId={NEXT.videoId} video={NEXT} segments={[]} />);

    expect(element().hasAttribute("src")).toBe(false);
    expect(revokeObjectURL).toHaveBeenCalledWith(`blob:${ID}`);
  });

  it("says it loads again when the user skips back before the next video is in", async () => {
    const onLoading = vi.fn<(loading: boolean) => void>();
    const player = (videoId: string) => (
      <MusicPlayer videoId={videoId} video={meta()} segments={[]} onLoading={onLoading} />
    );
    const { rerender } = render(player(ID), { wrapper: IntlWrapper });
    await playing(ID);
    fetchWholeSound.mockReturnValue(new Promise(() => undefined));

    rerender(player(NEXT.videoId));
    rerender(player(ID));

    // The skipped one never asks for its sound: A twice
    await waitFor(() => {
      expect(fetchWholeSound).toHaveBeenCalledTimes(2);
    });
    expect(onLoading).toHaveBeenLastCalledWith(true);
  });
});

describe("MusicPlayer: next video, late or failed", () => {
  it("never plays the sound of a video skipped past that arrives late", async () => {
    let arrive: (sound: Blob) => void = () => undefined;
    fetchWholeSound.mockReturnValueOnce(new Promise((resolve) => (arrive = resolve)));
    const { rerender } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await waitFor(() => {
      expect(fetchWholeSound).toHaveBeenCalled();
    });
    rerender(<MusicPlayer videoId={NEXT.videoId} video={NEXT} segments={[]} />);
    await playing(NEXT.videoId);

    arrive(soundOf(ID));
    await pause();

    expect(element().src).toBe(`blob:${NEXT.videoId}`);
  });
});

describe("MusicPlayer: next video after a failure", () => {
  it("plays the next video after one that failed", async () => {
    fetchWholeSound.mockRejectedValueOnce(new Error("The sound stalled"));
    const { rerender } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });
    await screen.findByRole("alert");

    rerender(<MusicPlayer videoId={NEXT.videoId} video={NEXT} segments={[]} />);

    await playing(NEXT.videoId);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("MusicPlayer: Local Copy", () => {
  it("plays the Local Copy from the phone and says so, and loads the sound once it is gone", async () => {
    playableCopy.mockResolvedValueOnce({ file: new File(["v"], "copy"), type: "video/mp4" });
    const { rerender } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });

    expect(await screen.findByText("Spielt vom Gerät")).toBeTruthy();
    expect(element().src).toBe("blob:copy");
    expect(createObjectURL.mock.lastCall?.[0].type).toBe("video/mp4");
    expect(fetchWholeSound).not.toHaveBeenCalled();
    expect(marked.videoId).toBe(ID);

    playableCopy.mockRejectedValueOnce(new Error("no storage"));
    rerender(<MusicPlayer videoId={NEXT.videoId} video={NEXT} segments={[]} />);

    await playing(NEXT.videoId);
    expect(screen.queryByText("Spielt vom Gerät")).toBeNull();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:copy");
    expect(marked.videoId).toBeNull();
  });
});

// What the <video> was handed last
const played = () => createObjectURL.mock.lastCall?.[0] ?? new Blob();
const cleared = () => bytesOf(soundFile({ length: 0 }));

describe("MusicPlayer: the stated length", () => {
  it("plays the sound with the length it states cleared, from its whole sound and from its Local Copy", async () => {
    fetchWholeSound.mockResolvedValueOnce(soundFile({ length: SONG_LENGTH }));
    const { rerender } = render(<MusicPlayer videoId={ID} video={meta()} segments={[]} />, {
      wrapper: IntlWrapper,
    });

    await waitFor(() => {
      expect(createObjectURL).toHaveBeenCalledTimes(1);
    });
    expect(await bytesOf(played())).toEqual(await cleared());

    const copy = new File([soundFile({ length: SONG_LENGTH })], "copy");
    playableCopy.mockResolvedValueOnce({ file: copy, type: "audio/mp4" });
    rerender(<MusicPlayer videoId={NEXT.videoId} video={NEXT} segments={[]} />);

    await waitFor(() => {
      expect(createObjectURL).toHaveBeenCalledTimes(2);
    });
    expect(await bytesOf(played())).toEqual(await cleared());
  });
});

const UP_NEXT = "9bZkp7q19f0";
const loadedAhead = (videoId: string) =>
  waitFor(() => {
    expect(fetchWholeSound).toHaveBeenCalledWith(videoId, expect.any(AbortSignal));
  });

describe("MusicPlayer: Up Next", () => {
  it("loads Up Next ahead once this video is in, and plays that when it comes next", async () => {
    const { rerender } = render(
      <MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={UP_NEXT} />,
      { wrapper: IntlWrapper },
    );
    await loadedAhead(UP_NEXT);

    rerender(<MusicPlayer videoId={UP_NEXT} video={null} segments={[]} nextVideoId={null} />);

    await playing(UP_NEXT);
    expect(fetchWholeSound).toHaveBeenCalledTimes(2);
  });

  it("drops what it loaded ahead once another video is Up Next", async () => {
    const { rerender } = render(
      <MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={UP_NEXT} />,
      { wrapper: IntlWrapper },
    );
    await loadedAhead(UP_NEXT);

    rerender(<MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId="kJQP7kiw5Fk" />);

    await loadedAhead("kJQP7kiw5Fk");
    expect(signalOf(UP_NEXT)?.aborted).toBe(true);
  });
});

describe("MusicPlayer: Up Next, changed", () => {
  it("loads nothing ahead for a video that left Up Next before its check was done", async () => {
    let answer: (copy: null) => void = () => undefined;
    playableCopy.mockImplementation((videoId) =>
      videoId === UP_NEXT ? new Promise((resolve) => (answer = resolve)) : Promise.resolve(null),
    );
    const { rerender } = render(
      <MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={UP_NEXT} />,
      { wrapper: IntlWrapper },
    );
    await waitFor(() => {
      expect(playableCopy).toHaveBeenCalledWith(UP_NEXT, true);
    });

    rerender(<MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={null} />);
    answer(null);
    await pause();

    expect(fetchWholeSound).not.toHaveBeenCalledWith(UP_NEXT, expect.anything());
  });

  it("drops what it loaded ahead at once when the user picks another video", async () => {
    const { rerender } = render(
      <MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={UP_NEXT} />,
      { wrapper: IntlWrapper },
    );
    await loadedAhead(UP_NEXT);
    // The picked video takes its time: what was loaded ahead must not compete with it
    fetchWholeSound.mockReturnValueOnce(new Promise(() => undefined));

    rerender(<MusicPlayer videoId={NEXT.videoId} video={NEXT} segments={[]} nextVideoId={ID} />);

    await waitFor(() => {
      expect(signalOf(UP_NEXT)?.aborted).toBe(true);
    });
  });
});

describe("MusicPlayer: Up Next, kept or let go", () => {
  it("keeps what it loaded ahead when the video picked next has the same Up Next", async () => {
    const { rerender } = render(
      <MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={UP_NEXT} />,
      { wrapper: IntlWrapper },
    );
    await loadedAhead(UP_NEXT);

    rerender(
      <MusicPlayer videoId={NEXT.videoId} video={NEXT} segments={[]} nextVideoId={UP_NEXT} />,
    );
    await playing(NEXT.videoId);
    await pause();

    expect(fetchWholeSound.mock.calls.filter(([id]) => id === UP_NEXT)).toHaveLength(1);
    expect(signalOf(UP_NEXT)?.aborted).toBe(false);
  });
});

describe("MusicPlayer: Up Next, leaving", () => {
  it("lets go of what it loaded ahead once the page leaves", async () => {
    const { unmount } = render(
      <MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={UP_NEXT} />,
      { wrapper: IntlWrapper },
    );
    await loadedAhead(UP_NEXT);

    unmount();

    expect(signalOf(UP_NEXT)?.aborted).toBe(true);
  });
});

describe("MusicPlayer: Up Next, a failed Pre-load", () => {
  it("loads the video as before when loading it ahead failed", async () => {
    fetchWholeSound.mockImplementation((videoId) =>
      videoId === UP_NEXT && fetchWholeSound.mock.calls.length === 2
        ? Promise.reject(new Error("offline"))
        : Promise.resolve(soundOf(videoId)),
    );
    const { rerender } = render(
      <MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={UP_NEXT} />,
      { wrapper: IntlWrapper },
    );
    await loadedAhead(UP_NEXT);

    rerender(<MusicPlayer videoId={UP_NEXT} video={meta()} segments={[]} nextVideoId={null} />);

    await playing(UP_NEXT);
    expect(fetchWholeSound).toHaveBeenCalledTimes(3);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("MusicPlayer: Up Next, storage unreadable", () => {
  it("loads ahead all the same when the phone's storage cannot be read", async () => {
    playableCopy.mockRejectedValue(new Error("no folder"));
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={UP_NEXT} />, {
      wrapper: IntlWrapper,
    });

    await waitFor(() => {
      expect(fetchWholeSound).toHaveBeenCalledWith(UP_NEXT, expect.any(AbortSignal));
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
    await waitFor(() => {
      expect(playableCopy).toHaveBeenCalledWith(UP_NEXT, true);
    });
    const offline = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    rerender(<MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId="kJQP7kiw5Fk" />);
    await pause();

    expect(fetchWholeSound).toHaveBeenCalledOnce();
    offline.mockRestore();
  });
});

describe("MusicPlayer: Up Next, not before this video is in", () => {
  it("loads nothing ahead until this video is in", async () => {
    let arrive: (sound: Blob) => void = () => undefined;
    fetchWholeSound.mockReturnValueOnce(new Promise((resolve) => (arrive = resolve)));
    render(<MusicPlayer videoId={ID} video={meta()} segments={[]} nextVideoId={UP_NEXT} />, {
      wrapper: IntlWrapper,
    });
    await waitFor(() => {
      expect(fetchWholeSound).toHaveBeenCalledOnce();
    });
    await pause();
    expect(fetchWholeSound).toHaveBeenCalledOnce();

    act(() => {
      arrive(soundOf(ID));
    });

    await loadedAhead(UP_NEXT);
  });
});
