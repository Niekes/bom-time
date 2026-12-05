// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { VideoDescription } from "@/features/music/components/video-description";

describe("VideoDescription", () => {
  it("opens YouTube video links in Music and other links in a new tab", () => {
    render(
      <VideoDescription text={"Shop https://shop.example/x\nNext https://youtu.be/dQw4w9WgXcQ"} />,
    );

    const shop = screen.getByRole("link", { name: "https://shop.example/x" });
    expect(shop.getAttribute("href")).toBe("https://shop.example/x");
    expect(shop.getAttribute("target")).toBe("_blank");
    expect(shop.getAttribute("rel")).toBe("noopener noreferrer");
    const next = screen.getByRole("link", { name: "https://youtu.be/dQw4w9WgXcQ" });
    expect(next.getAttribute("href")).toBe("/music/watch/dQw4w9WgXcQ");
    expect(next.getAttribute("target")).toBeNull();
  });
});
