// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vite-plus/test";

import type { LocalCopy, TransferResult } from "@/features/music/api/local-copy-store";
import type { LocalCopies } from "@/features/music/hooks/use-local-copies";

const store = vi.hoisted(() => ({
  localCopyKey: ({ videoId, kind }: { videoId: string; kind: string }) => `${videoId}-${kind}`,
  listLocalCopies: vi.fn<() => Promise<LocalCopy[]>>(),
  deleteLocalCopy: vi.fn<(copy: unknown) => Promise<void>>(() => Promise.resolve()),
  deleteAllLocalCopies: vi.fn<() => Promise<void>>(() => Promise.resolve()),
  completeLocalCopies: vi.fn<() => Promise<void>>(() => Promise.resolve()),
  allFit: vi.fn<(metas: unknown[]) => Promise<boolean>>(() => Promise.resolve(true)),
  planLocalCopies: vi.fn<(metas: unknown[]) => Promise<void>>(() => Promise.resolve()),
  transfer:
    vi.fn<
      (
        meta: unknown,
        onProgress: (stored: number, size: number | null) => void,
        signal: AbortSignal,
      ) => Promise<TransferResult>
    >(),
}));
vi.mock("@/features/music/api/local-copy-store", () => store);

// The store lives in the module: a fresh one per test
let hooks: typeof import("@/features/music/hooks/use-local-copies");
beforeEach(async () => {
  vi.resetModules();
  hooks = await import("@/features/music/hooks/use-local-copies");
  store.listLocalCopies.mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const META = {
  videoId: "dQw4w9WgXcQ",
  kind: "audio" as const,
  title: "Song",
  author: "Rick",
  lengthSeconds: 212,
};
const KEY = "dQw4w9WgXcQ-audio";

describe("useLocalCopies", () => {
  it("reads the phone's copies on first use, and none when the storage fails", async () => {
    store.listLocalCopies.mockResolvedValueOnce([{ ...META, stored: 3, size: 3 }]);
    const { result } = renderHook(() => hooks.useLocalCopies());
    expect(result.current.copies).toBeNull();
    await waitFor(() => {
      expect(result.current.copies).toEqual([{ ...META, stored: 3, size: 3 }]);
    });
    renderHook(() => hooks.useLocalCopies());
    expect(store.listLocalCopies).toHaveBeenCalledOnce();

    vi.resetModules();
    hooks = await import("@/features/music/hooks/use-local-copies");
    store.listLocalCopies.mockRejectedValueOnce(new Error("no storage"));
    const failed = renderHook(() => hooks.useLocalCopies());
    await waitFor(() => {
      expect(failed.result.current.copies).toEqual([]);
    });
  });
});

// A promise the test settles when it likes
const later = <T>() => {
  let settle = (_value: T) => {};
  const promise = new Promise<T>((resolve) => {
    settle = resolve;
  });
  return { promise, settle };
};

// The hook, once it has read the phone's copies
const mounted = async (copies: LocalCopy[] = []) => {
  store.listLocalCopies.mockResolvedValueOnce(copies);
  const hook = renderHook(() => hooks.useLocalCopies());
  await waitFor(() => {
    expect(hook.result.current.copies).toEqual(copies);
  });
  return hook.result;
};

const idle = (result: { current: LocalCopies }) =>
  waitFor(() => {
    expect(result.current.running.size).toBe(0);
  });

const second = { ...META, videoId: "oHg5SJYRHA0", title: "Two" };
const third = { ...META, videoId: "aaaaaaaaaaa", title: "Three" };

describe("keepAllLocally: one transfer", () => {
  it("shows a transfer's progress and drops it when done", async () => {
    const done = later<TransferResult>();
    store.transfer.mockImplementation((_meta, onProgress) => {
      onProgress(0, null);
      onProgress(2, 4);
      return done.promise;
    });
    const other = { ...META, kind: "video" as const, stored: 1, size: 2 };
    const result = await mounted([other]);

    await act(() => hooks.keepAllLocally([{ ...META, extra: true } as typeof META]));

    expect(store.transfer.mock.calls[0]?.[0]).toEqual(META);
    expect(result.current.running.has(KEY)).toBe(true);
    expect(result.current.copies).toEqual([other, { ...META, stored: 2, size: 4 }]);
    act(() => {
      done.settle("done");
    });
    await idle(result);
    expect(result.current.problems.size).toBe(0);
  });
});

describe("keepAllLocally: a failed transfer", () => {
  it("keeps why it stopped, and its entry to resume, until it is tried again", async () => {
    store.transfer.mockResolvedValueOnce("failed").mockRejectedValueOnce(new TypeError("offline"));
    const result = await mounted();

    await act(() => hooks.keepAllLocally([META]));
    await idle(result);
    expect(result.current.problems.get(KEY)).toBe("failed");

    await act(() => hooks.keepAllLocally([META]));
    await idle(result);
    expect(store.transfer).toHaveBeenCalledTimes(2);
    expect(result.current.problems.get(KEY)).toBe("failed");
    expect(store.deleteLocalCopy).not.toHaveBeenCalled();
  });
});

describe("keepAllLocally, before the copies are read", () => {
  it("lists the copy it transfers, even when writing the entries down failed", async () => {
    store.transfer.mockImplementation((_meta, onProgress) => {
      onProgress(1, 2);
      return Promise.resolve("failed");
    });
    store.planLocalCopies.mockRejectedValueOnce(new Error("no storage"));

    await hooks.keepAllLocally([META]);
    const { result } = renderHook(() => hooks.useLocalCopies());

    expect(result.current.copies).toEqual([{ ...META, stored: 1, size: 2 }]);
  });
});

describe("keepAllLocally, before the copies are read: one already there", () => {
  it("reads the copies first, so one already kept is not copied again", async () => {
    store.listLocalCopies.mockResolvedValue([{ ...META, stored: 3, size: 3 }]);

    await hooks.keepAllLocally([META]);

    expect(store.transfer).not.toHaveBeenCalled();
  });
});

describe("keepAllLocally: the order", () => {
  it("copies each video once, one after another, passing over one kept in either kind", async () => {
    const order: string[] = [];
    store.transfer.mockImplementation((meta) => {
      order.push((meta as typeof META).videoId);
      return Promise.resolve("done");
    });
    const result = await mounted([{ ...second, kind: "video", stored: 5, size: 5 }]);

    await act(() => hooks.keepAllLocally([META, second, third, META]));
    await idle(result);

    expect(order).toEqual([META.videoId, third.videoId]);
    // Written down before copying, so a reload goes on with the rest
    expect(store.planLocalCopies).toHaveBeenCalledWith([META, third]);
  });
});

describe("keepAllLocally: the space check", () => {
  it("shows the videos as running during it, and a second tap adds nothing", async () => {
    const fit = later<boolean>();
    store.allFit.mockReturnValueOnce(fit.promise);
    store.transfer.mockResolvedValue("done");
    const result = await mounted();

    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = hooks.keepAllLocally([META, second]);
    });
    expect(result.current.running).toEqual(new Set([KEY, "oHg5SJYRHA0-audio"]));
    await act(() => hooks.keepAllLocally([META, second]));
    fit.settle(true);
    await act(() => first);
    await idle(result);

    expect(store.allFit).toHaveBeenCalledOnce();
    expect(store.transfer).toHaveBeenCalledTimes(2);
  });

  it("refuses at once when they cannot all fit, and tries when the sizes are unknown", async () => {
    store.allFit.mockResolvedValueOnce(false).mockRejectedValueOnce(new Error("offline"));
    store.transfer.mockResolvedValue("done");
    const result = await mounted();

    await act(() => hooks.keepAllLocally([META, second]));
    expect(store.transfer).not.toHaveBeenCalled();
    expect(result.current.problems.get(KEY)).toBe("no-space");
    expect(result.current.running.size).toBe(0);

    await act(() => hooks.keepAllLocally([META, second]));
    await idle(result);
    expect(store.transfer).toHaveBeenCalledTimes(2);
  });
});

describe("keepAllLocally: when it stops", () => {
  it("does nothing when all are kept already", async () => {
    await mounted([{ ...META, stored: 5, size: 5 }]);

    await act(() => hooks.keepAllLocally([META]));

    expect(store.allFit).not.toHaveBeenCalled();
    expect(store.transfer).not.toHaveBeenCalled();
  });

  it("stops once the phone is full, and deletes the copy that did not fit", async () => {
    store.transfer.mockResolvedValueOnce("no-space");
    // Deleting a waiting one may fail: it is tried again by a later resume
    store.deleteLocalCopy.mockResolvedValueOnce().mockRejectedValueOnce(new Error("no storage"));
    const result = await mounted();

    await act(() => hooks.keepAllLocally([META, second]));
    await idle(result);

    expect(store.transfer).toHaveBeenCalledOnce();
    // The one that did not fit, and the empty entry of the one that waited, or a resume retries it
    expect(store.deleteLocalCopy.mock.calls).toEqual([[META], [second]]);
    expect(result.current.problems.get(KEY)).toBe("no-space");
  });
});

describe("keepAllLocally: a video the server cannot build", () => {
  it("goes on past it, and deletes its entry", async () => {
    store.transfer.mockResolvedValueOnce("unavailable").mockResolvedValueOnce("done");
    const result = await mounted();

    await act(() => hooks.keepAllLocally([META, second]));
    await idle(result);

    expect(store.transfer).toHaveBeenCalledTimes(2);
    expect(store.deleteLocalCopy).toHaveBeenCalledWith(META);
    expect(result.current.problems.get(KEY)).toBe("unavailable");
  });
});

describe("keepAllLocally: a video the server cannot build, asked again", () => {
  it("does not try it again until the app reloads", async () => {
    store.transfer.mockResolvedValueOnce("unavailable");
    const result = await mounted();
    await act(() => hooks.keepAllLocally([META]));
    await idle(result);

    await act(() => hooks.keepAllLocally([META]));

    expect(store.transfer).toHaveBeenCalledOnce();
  });
});

describe("whenKept", () => {
  it("waits for the copies, then tells whether all are kept or cannot be built", async () => {
    const done = later<TransferResult>();
    store.transfer
      .mockResolvedValueOnce("unavailable")
      .mockImplementationOnce((_meta, onProgress) => {
        onProgress(4, 4);
        return done.promise;
      })
      .mockResolvedValueOnce("failed");
    await mounted();

    await act(() => hooks.keepAllLocally([META, second]));
    const kept = hooks.whenKept([META, second]);
    act(() => {
      done.settle("done");
    });
    expect(await kept).toBe(true);

    await act(() => hooks.keepAllLocally([third]));
    expect(await hooks.whenKept([third])).toBe(false);
  });

  it("counts nothing as kept before the copies are read", async () => {
    expect(await hooks.whenKept([META])).toBe(false);
  });
});

describe("keepAllLocally: a failed clean-up", () => {
  it("does not stop the line", async () => {
    store.transfer.mockResolvedValueOnce("unavailable").mockResolvedValueOnce("done");
    store.deleteLocalCopy.mockRejectedValueOnce(new Error("no storage"));
    const result = await mounted();

    await act(() => hooks.keepAllLocally([META, second]));
    await idle(result);

    expect(store.transfer).toHaveBeenCalledTimes(2);
  });
});

describe("removeLocalCopy, during the space check", () => {
  it("keeps the deleted copy out of line, and out of the plan a reload goes on with", async () => {
    const fit = later<boolean>();
    store.allFit.mockReturnValueOnce(fit.promise);
    store.transfer.mockResolvedValue("done");
    const result = await mounted();

    let keeping: Promise<void> = Promise.resolve();
    act(() => {
      keeping = hooks.keepAllLocally([META, second]);
    });
    await act(() => hooks.removeLocalCopy(second));
    fit.settle(true);
    await act(() => keeping);
    await idle(result);

    expect(store.transfer.mock.calls.map(([meta]) => meta)).toEqual([META]);
    expect(store.planLocalCopies).toHaveBeenCalledWith([META]);
  });
});

describe("removeLocalCopy", () => {
  it("cancels a running transfer and deletes the copy only once its last write landed", async () => {
    const land = later<undefined>();
    store.transfer.mockImplementation(
      (_meta, _onProgress, signal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => {
            void land.promise.then(() => {
              reject(new Error("aborted"));
            });
          });
        }),
    );
    const result = await mounted();
    await act(() => hooks.keepAllLocally([META]));

    const removing = hooks.removeLocalCopy(META);
    await Promise.resolve();
    expect(store.deleteLocalCopy).not.toHaveBeenCalled();
    land.settle(undefined);
    await act(() => removing);

    expect(store.deleteLocalCopy).toHaveBeenCalledWith(META);
    expect(result.current.running.size).toBe(0);
    expect(result.current.problems.size).toBe(0);
  });
});

describe("removeLocalCopy, of a copy on the phone", () => {
  it("drops it from the list without reading every copy again", async () => {
    const result = await mounted([
      { ...META, stored: 1, size: 1 },
      { ...second, stored: 1, size: 1 },
    ]);

    await act(() => hooks.removeLocalCopy(META));

    expect(result.current.copies).toEqual([{ ...second, stored: 1, size: 1 }]);
    expect(store.listLocalCopies).toHaveBeenCalledOnce();
  });
});

describe("removeCopiesOf", () => {
  it("deletes the video's copies in either kind, and no other video's", async () => {
    store.listLocalCopies.mockResolvedValue([
      { ...META, stored: 1, size: 1 },
      { ...META, kind: "video", stored: 1, size: 1 },
      { ...second, stored: 1, size: 1 },
    ]);

    await hooks.removeCopiesOf(META.videoId);

    expect(store.deleteLocalCopy.mock.calls.map(([copy]) => copy)).toEqual([
      expect.objectContaining({ videoId: META.videoId, kind: "audio" }),
      expect.objectContaining({ videoId: META.videoId, kind: "video" }),
    ]);
  });
});

describe("removeLocalCopy, while copies wait", () => {
  it("takes a waiting copy out of line, and skips one asked for again while it is deleted", async () => {
    const first = later<TransferResult>();
    store.transfer.mockReturnValueOnce(first.promise).mockResolvedValue("done");
    const deleted = later<undefined>();
    store.deleteLocalCopy.mockReturnValueOnce(deleted.promise);
    const result = await mounted();
    await act(() => hooks.keepAllLocally([META, second]));

    let removing: Promise<void> = Promise.resolve();
    act(() => {
      removing = hooks.removeLocalCopy(second);
    });
    expect(result.current.running.has("oHg5SJYRHA0-audio")).toBe(false);
    // Asked for again while it is still being deleted: it waits, then is skipped
    await act(() => hooks.keepAllLocally([second]));
    act(() => {
      first.settle("done");
    });
    await idle(result);
    deleted.settle(undefined);
    await act(() => removing);

    expect(store.transfer).toHaveBeenCalledOnce();
  });
});

describe("removeAllLocalCopies", () => {
  it("stops the running transfer and the waiting ones, then deletes every copy at once", async () => {
    const land = later<undefined>();
    store.transfer.mockImplementation(
      (_meta, _onProgress, signal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => {
            void land.promise.then(() => {
              reject(new Error("aborted"));
            });
          });
        }),
    );
    const result = await mounted([{ ...third, stored: 1, size: 1 }]);
    await act(() => hooks.keepAllLocally([META, second]));

    const removing = hooks.removeAllLocalCopies();
    await Promise.resolve();
    // The folder would refuse to go while a piece is still being written into it
    expect(store.deleteAllLocalCopies).not.toHaveBeenCalled();
    land.settle(undefined);
    await act(() => removing);

    expect(store.deleteAllLocalCopies).toHaveBeenCalledOnce();
    expect(store.deleteLocalCopy).not.toHaveBeenCalled();
    // The one waiting its turn never started
    expect(store.transfer).toHaveBeenCalledOnce();
    expect(result.current).toEqual({ copies: [], running: new Set(), problems: new Map() });
  });

  it("reads the phone again when it refuses, so the list shows what is left", async () => {
    const left = { ...META, stored: 1, size: 1 };
    const result = await mounted([left, { ...second, stored: 1, size: 1 }]);
    store.deleteAllLocalCopies.mockRejectedValueOnce(new Error("refused"));
    store.listLocalCopies.mockResolvedValueOnce([left]);

    await act(() => expect(hooks.removeAllLocalCopies()).rejects.toThrow("refused"));

    expect(result.current.copies).toEqual([left]);
  });
});

describe("removeAllLocalCopies, while copies are asked for", () => {
  it("starts no copy until every copy is deleted", async () => {
    const deleted = later<undefined>();
    store.deleteAllLocalCopies.mockReturnValueOnce(deleted.promise);
    store.transfer.mockResolvedValue("done");
    const result = await mounted();

    const removing = hooks.removeAllLocalCopies();
    // As a resume would, when the app comes back to the front meanwhile
    await act(() => hooks.keepAllLocally([META]));
    deleted.settle(undefined);
    await act(() => removing);

    expect(store.transfer).not.toHaveBeenCalled();
    expect(result.current.running.size).toBe(0);
  });

  it("leaves out a copy whose space check was still running", async () => {
    const fit = later<boolean>();
    store.allFit.mockReturnValueOnce(fit.promise);
    await mounted();
    const keeping = hooks.keepAllLocally([META]);

    await act(() => hooks.removeAllLocalCopies());
    fit.settle(true);
    await act(() => keeping);

    expect(store.planLocalCopies).toHaveBeenCalledWith([]);
    expect(store.transfer).not.toHaveBeenCalled();
  });
});

describe("useResumeLocalCopies", () => {
  it("resumes unfinished copies when the app opens and comes back", async () => {
    store.listLocalCopies.mockResolvedValue([
      { ...META, stored: 1, size: 3 },
      { ...META, kind: "video", stored: 3, size: 3 },
    ]);
    store.transfer.mockResolvedValue("failed");
    renderHook(() => {
      hooks.useResumeLocalCopies();
    });
    // Before the copies are read there is nothing to resume
    document.dispatchEvent(new Event("visibilitychange"));
    await waitFor(() => {
      expect(store.transfer).toHaveBeenCalledOnce();
    });
    // Then copies from before Offline get what it needs
    await waitFor(() => {
      expect(store.completeLocalCopies).toHaveBeenCalledOnce();
    });

    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(store.transfer).toHaveBeenCalledOnce();
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(store.transfer).toHaveBeenCalledTimes(2);
  });
});

describe("useWakeLockWhileCopying", () => {
  it("keeps the screen on while copies run, again when the app comes back, and lets it go when done", async () => {
    const release = vi.fn<() => Promise<void>>(() => Promise.resolve());
    const request = vi
      .fn<(type: string) => Promise<{ release: typeof release }>>(() =>
        Promise.resolve({ release }),
      )
      // Refused the first time (Low Power Mode): the copies go on regardless
      .mockRejectedValueOnce(new DOMException("Low Power Mode", "NotAllowedError"));
    Object.defineProperty(navigator, "wakeLock", { value: { request }, configurable: true });
    onTestFinished(() => {
      Reflect.deleteProperty(navigator, "wakeLock");
      Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    });
    const copy = later<TransferResult>();
    store.transfer.mockReturnValue(copy.promise);
    const result = await mounted();
    renderHook(() => {
      hooks.useWakeLockWhileCopying();
    });
    expect(request).not.toHaveBeenCalled();

    await act(() => hooks.keepAllLocally([META]));
    expect(request).toHaveBeenCalledWith("screen");

    // iOS lets it go while the app is in the back: it is taken again when the app comes back
    const show = (state: DocumentVisibilityState) => {
      act(() => {
        Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
      });
    };
    show("hidden");
    expect(request).toHaveBeenCalledOnce();
    show("visible");
    expect(request).toHaveBeenCalledTimes(2);
    expect(release).not.toHaveBeenCalled();

    act(() => {
      copy.settle("done");
    });
    await idle(result);
    await waitFor(() => {
      expect(release).toHaveBeenCalled();
    });
  });
});
