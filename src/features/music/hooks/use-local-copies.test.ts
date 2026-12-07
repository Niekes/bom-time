// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import type { LocalCopy, TransferResult } from "@/features/music/api/local-copy-store";

const store = vi.hoisted(() => ({
  localCopyKey: ({ videoId, kind }: { videoId: string; kind: string }) => `${videoId}-${kind}`,
  listLocalCopies: vi.fn<() => Promise<LocalCopy[]>>(),
  deleteLocalCopy: vi.fn<() => Promise<void>>(() => Promise.resolve()),
  completeLocalCopies: vi.fn<() => Promise<void>>(() => Promise.resolve()),
  allFit: vi.fn<(metas: unknown[]) => Promise<boolean>>(() => Promise.resolve(true)),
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

describe("keepLocally", () => {
  it("shows a transfer's progress, once only, and drops it when done", async () => {
    let done = (_result: TransferResult) => {};
    store.transfer.mockImplementation((_meta, onProgress) => {
      onProgress(0, null);
      onProgress(2, 4);
      return new Promise((resolve) => {
        done = resolve;
      });
    });
    const other = { ...META, kind: "video" as const, stored: 1, size: 1 };
    store.listLocalCopies.mockResolvedValueOnce([other]);
    const { result } = renderHook(() => hooks.useLocalCopies());
    await waitFor(() => {
      expect(result.current.copies).toEqual([other]);
    });

    act(() => {
      hooks.keepLocally({ ...META, extra: true } as typeof META);
      hooks.keepLocally(META);
    });

    expect(store.transfer).toHaveBeenCalledOnce();
    expect(store.transfer.mock.calls[0]?.[0]).toEqual(META);
    expect(result.current.running.has(KEY)).toBe(true);
    expect(result.current.copies).toEqual([other, { ...META, stored: 2, size: 4 }]);
    act(() => {
      done("done");
    });
    await waitFor(() => {
      expect(result.current.running.size).toBe(0);
    });
    expect(result.current.problems.size).toBe(0);
  });

  it("keeps why a transfer stopped, until it is tried again", async () => {
    store.transfer.mockResolvedValueOnce("failed").mockRejectedValueOnce(new TypeError("offline"));
    const { result } = renderHook(() => hooks.useLocalCopies());

    act(() => {
      hooks.keepLocally(META);
    });
    await waitFor(() => {
      expect(result.current.problems.get(KEY)).toBe("failed");
    });

    act(() => {
      hooks.keepLocally(META);
    });
    expect(result.current.problems.has(KEY)).toBe(false);
    await waitFor(() => {
      expect(result.current.problems.get(KEY)).toBe("failed");
    });
  });
});

describe("keepAllLocally", () => {
  const second = { ...META, videoId: "oHg5SJYRHA0", title: "Two" };
  const third = { ...META, videoId: "aaaaaaaaaaa", title: "Three" };

  it("copies one video after another, passing over one already kept", async () => {
    const order: string[] = [];
    store.transfer.mockImplementation((meta) => {
      order.push((meta as typeof META).videoId);
      return Promise.resolve("done");
    });
    store.listLocalCopies.mockResolvedValueOnce([{ ...second, stored: 5, size: 5 }]);
    const { result } = renderHook(() => hooks.useLocalCopies());
    await waitFor(() => {
      expect(result.current.copies).toHaveLength(1);
    });

    await act(() => hooks.keepAllLocally([META, second, third]));

    expect(order).toEqual([META.videoId, third.videoId]);
  });

  it("refuses at once when they cannot all fit, and tries when the sizes are unknown", async () => {
    store.allFit.mockResolvedValueOnce(false).mockRejectedValueOnce(new Error("offline"));
    store.transfer.mockResolvedValue("done");
    const { result } = renderHook(() => hooks.useLocalCopies());

    await act(() => hooks.keepAllLocally([META, second]));
    expect(store.transfer).not.toHaveBeenCalled();
    expect(result.current.problems.get(KEY)).toBe("no-space");

    await act(() => hooks.keepAllLocally([META, second]));
    expect(store.transfer).toHaveBeenCalledTimes(2);
  });

  it("does nothing when all are kept already", async () => {
    store.listLocalCopies.mockResolvedValueOnce([{ ...META, stored: 5, size: 5 }]);
    const { result } = renderHook(() => hooks.useLocalCopies());
    await waitFor(() => {
      expect(result.current.copies).toHaveLength(1);
    });

    await act(() => hooks.keepAllLocally([META]));

    expect(store.allFit).not.toHaveBeenCalled();
    expect(store.transfer).not.toHaveBeenCalled();
  });

  it("stops once the phone is full", async () => {
    store.transfer.mockResolvedValueOnce("no-space");
    renderHook(() => hooks.useLocalCopies());

    await act(() => hooks.keepAllLocally([META, second]));

    expect(store.transfer).toHaveBeenCalledOnce();
  });
});

describe("a transfer that stops", () => {
  it("deletes a copy that does not fit", async () => {
    store.transfer.mockResolvedValueOnce("no-space");
    const { result } = renderHook(() => hooks.useLocalCopies());

    act(() => {
      hooks.keepLocally(META);
    });

    await waitFor(() => {
      expect(store.deleteLocalCopy).toHaveBeenCalledWith(META);
    });
    expect(result.current.problems.get(KEY)).toBe("no-space");
  });

  it("cancels a running transfer and deletes the copy only once its last write landed", async () => {
    // Progress before the copies are read: the list starts with this one
    let land = () => {};
    store.transfer.mockImplementation(
      (_meta, onProgress, signal) =>
        new Promise((_resolve, reject) => {
          onProgress(0, null);
          signal.addEventListener("abort", () => {
            land = () => {
              reject(new Error("aborted"));
            };
          });
        }),
    );
    const { result } = renderHook(() => hooks.useLocalCopies());
    act(() => {
      hooks.keepLocally(META);
    });

    const removing = hooks.removeLocalCopy(META);
    await Promise.resolve();
    expect(store.deleteLocalCopy).not.toHaveBeenCalled();
    // A resume while it is being deleted does not bring it back
    hooks.keepLocally(META);
    expect(store.transfer).toHaveBeenCalledOnce();
    land();
    await act(() => removing);

    expect(store.deleteLocalCopy).toHaveBeenCalledWith(META);
    expect(result.current.running.size).toBe(0);
    expect(result.current.problems.size).toBe(0);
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
