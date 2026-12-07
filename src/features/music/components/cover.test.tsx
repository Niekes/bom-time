// @vitest-environment jsdom
import { fireEvent, render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { Cover } from "@/features/music/components/cover";

describe("Cover", () => {
  it("shows the thumbnail, and the record's artwork over it once loaded", async () => {
    const onCover = vi.fn<(videoId: string) => void>();
    const { container } = render(
      <Cover videoId="dQw4w9WgXcQ" sizes="48px" className="size-12" onCover={onCover} />,
    );
    const [thumbnail, cover] = [...container.querySelectorAll("img")];
    expect(thumbnail?.getAttribute("src")).toBe("/api/music/stream/vi/dQw4w9WgXcQ/mqdefault.jpg");
    expect(cover?.getAttribute("src")).toBe("/api/music/cover/dQw4w9WgXcQ");
    expect(cover?.className).toContain("opacity-0");

    fireEvent.load(cover as HTMLImageElement);

    // next/image calls onLoad once the picture is decoded, a tick later
    await waitFor(() => {
      expect(onCover).toHaveBeenCalledWith("dQw4w9WgXcQ");
    });
    expect(cover?.className).not.toContain("opacity-0");
  });
});
