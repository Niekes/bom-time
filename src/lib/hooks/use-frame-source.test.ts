// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { createFrameEmitter } from "@/lib/audio/frame-source";
import { useFrameSource } from "@/lib/hooks/use-frame-source";

describe("useFrameSource", () => {
  it("hands frames to the latest callback while enabled", () => {
    const source = createFrameEmitter<number>();
    const onFrame = vi.fn<(frame: number) => void>();
    const { rerender } = renderHook(
      ({ enabled }) => {
        useFrameSource(source, onFrame, { enabled });
      },
      {
        initialProps: { enabled: true },
      },
    );

    act(() => {
      source.emit(1);
    });
    rerender({ enabled: false });
    act(() => {
      source.emit(2);
    });

    expect(onFrame.mock.calls).toEqual([[1]]);
  });
});
