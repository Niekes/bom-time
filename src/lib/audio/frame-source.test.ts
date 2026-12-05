import { describe, expect, it, vi } from "vite-plus/test";

import { createFrameEmitter } from "@/lib/audio/frame-source";

describe("createFrameEmitter", () => {
  it("sends each frame to its subscribers until they leave, and keeps the last one", () => {
    const emitter = createFrameEmitter<number>();
    const listener = vi.fn<(frame: number) => void>();
    const leave = emitter.subscribe(listener);

    emitter.emit(1);
    leave();
    emitter.emit(2);

    expect(listener.mock.calls).toEqual([[1]]);
    expect(emitter.latest).toBe(2);
  });
});
