import { afterEach, describe, expect, it, onTestFinished, vi } from "vite-plus/test";

import { fetchWholeSound } from "@/features/music/api/whole-sound";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

// The sound stream the server names for the video, on the app's stream route (ADR 0027)
const SOURCE = "/api/music/download/dQw4w9WgXcQ";
const STREAM = "/api/music/stream/googlevideo/rr1---sn-a.googlevideo.com/videoplayback?itag=140";
const sound = (size: number) => Promise.resolve(Response.json({ audio: { size, url: STREAM } }));
const part = (body: string) => Promise.resolve(new Response(body, { status: 206 }));
// A piece whose connection drops after these bytes arrived
const broken = (body: string) => {
  let sent = false;
  const stream = new ReadableStream<Uint8Array>({
    pull: (controller) => {
      if (sent) controller.error(new TypeError("network"));
      else controller.enqueue(new TextEncoder().encode(body));
      sent = true;
    },
  });
  return Promise.resolve(new Response(stream, { status: 206 }));
};

afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});

// Fake timers, with AbortSignal.timeout on them: Node's own timer for it ignores the fake clock
const onFakeClock = () => {
  vi.useFakeTimers();
  vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
    const controller = new AbortController();
    setTimeout(() => {
      controller.abort(new DOMException("stalled", "TimeoutError"));
    }, ms);
    return controller.signal;
  });
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
};

// An answer that never comes, until the request is aborted
const hanging = (_url: unknown, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(init.signal?.reason as Error);
    });
  });

const run = () =>
  fetchWholeSound("dQw4w9WgXcQ", new AbortController().signal).catch((error: unknown) => error);

describe("fetchWholeSound", () => {
  it("pulls the whole sound stream the server names, as one sound file", async () => {
    fetchMock.mockReturnValueOnce(sound(3)).mockReturnValueOnce(part("abc"));

    const file = await fetchWholeSound("dQw4w9WgXcQ", new AbortController().signal);

    expect(fetchMock.mock.calls[0]?.[0]).toBe(SOURCE);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(STREAM);
    expect(fetchMock.mock.calls[1]?.[1]?.headers).toEqual({ range: "bytes=0-7999999" });
    expect(file?.type).toBe("audio/mp4");
    expect(await file?.text()).toBe("abc");
  });

  it("goes on where a piece stopped short", async () => {
    fetchMock
      .mockReturnValueOnce(sound(4))
      .mockReturnValueOnce(part("ab"))
      .mockReturnValueOnce(part("cd"));

    const file = await fetchWholeSound("dQw4w9WgXcQ", new AbortController().signal);

    expect(fetchMock.mock.lastCall?.[1]?.headers).toEqual({ range: "bytes=2-8000001" });
    expect(await file?.text()).toBe("abcd");
  });
});

describe("fetchWholeSound, a dropped connection", () => {
  it("keeps what arrived when the connection drops, and goes on from there", async () => {
    fetchMock
      .mockReturnValueOnce(sound(4))
      .mockReturnValueOnce(broken("ab"))
      .mockReturnValueOnce(part("cd"));

    const file = await fetchWholeSound("dQw4w9WgXcQ", new AbortController().signal);

    expect(fetchMock.mock.lastCall?.[1]?.headers).toEqual({ range: "bytes=2-8000001" });
    expect(await file?.text()).toBe("abcd");
  });
});

describe("fetchWholeSound, without a network", () => {
  it("tries again, and gives up after 30 seconds without a byte", async () => {
    vi.useFakeTimers();
    fetchMock.mockReturnValueOnce(sound(3)).mockRejectedValue(new TypeError("offline"));

    const caught = run();
    await vi.advanceTimersByTimeAsync(29_000);
    const tries = fetchMock.mock.calls.length;
    await vi.advanceTimersByTimeAsync(1_000);

    expect(tries).toBeGreaterThan(2);
    expect(await caught).toBeInstanceOf(Error);
  });

  it("goes on once the network is back", async () => {
    vi.useFakeTimers();
    fetchMock
      .mockReturnValueOnce(sound(3))
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockReturnValueOnce(part("abc"));

    const file = run();
    await vi.advanceTimersByTimeAsync(5_000);

    expect(await ((await file) as Blob).text()).toBe("abc");
  });
});

describe("fetchWholeSound, failures", () => {
  it("never takes an error answer for part of the sound", async () => {
    vi.useFakeTimers();
    fetchMock
      .mockReturnValueOnce(sound(3))
      .mockResolvedValueOnce(new Response("nope", { status: 502 }))
      .mockReturnValueOnce(part("abc"));

    const file = run();
    await vi.advanceTimersByTimeAsync(5_000);

    expect(await ((await file) as Blob).text()).toBe("abc");
  });
});

describe("fetchWholeSound, a piece that hangs", () => {
  it("gives up on a piece that brings nothing for 30 seconds", async () => {
    onFakeClock();
    fetchMock.mockReturnValueOnce(sound(3)).mockImplementationOnce(hanging);

    const caught = run();
    await vi.advanceTimersByTimeAsync(30_000);

    expect(await caught).toBeInstanceOf(Error);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("fetchWholeSound, stopping", () => {
  it("stops at once when the sound is no longer wanted", async () => {
    const controller = new AbortController();
    fetchMock.mockReturnValueOnce(sound(3)).mockImplementationOnce(hanging);

    const caught = fetchWholeSound("dQw4w9WgXcQ", controller.signal).catch(
      (error: unknown) => error,
    );
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    controller.abort();

    expect(await caught).toMatchObject({ name: "AbortError" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("fetchWholeSound, no sound", () => {
  it("is null for a video without a sound stream", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ audio: null }));

    expect(await run()).toBeNull();
  });
});

describe("fetchWholeSound, the 30 seconds", () => {
  it("counts them from the last byte, also when a piece stalls halfway", async () => {
    onFakeClock();
    fetchMock
      .mockReturnValueOnce(sound(3))
      .mockImplementationOnce((_url, init) => {
        const body = new ReadableStream<Uint8Array>({
          start: (controller) => {
            controller.enqueue(new TextEncoder().encode("a"));
            init?.signal?.addEventListener("abort", () => {
              controller.error(init.signal?.reason);
            });
          },
        });
        return Promise.resolve(new Response(body, { status: 206 }));
      })
      .mockRejectedValue(new TypeError("offline"));

    const caught = run();
    await vi.advanceTimersByTimeAsync(31_000);

    expect(await caught).toBeInstanceOf(Error);
  });

  it("gives up when the sound's address does not come", async () => {
    onFakeClock();
    fetchMock.mockImplementationOnce(hanging);

    const caught = run();
    await vi.advanceTimersByTimeAsync(30_000);

    expect(await caught).toMatchObject({ name: "TimeoutError" });
  });
});
