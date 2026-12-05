// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/features/music/utils/test-intl";

const linkStatus = vi.hoisted(() => ({ pending: false }));
vi.mock("next/link", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/link")>()),
  useLinkStatus: () => linkStatus,
}));

const { VideoCard } = await import("@/features/music/components/search-results");

const video = {
  type: "video" as const,
  videoId: "dQw4w9WgXcQ",
  title: "Never Gonna Give You Up",
  author: "Rick Astley",
  lengthSeconds: 213,
  published: 0,
  thumbnail: "/thumb.jpg",
};

afterEach(cleanup);

describe("VideoCard", () => {
  it("covers the thumbnail while its watch page loads", () => {
    linkStatus.pending = true;
    const { container } = render(<VideoCard video={video} />, { wrapper: IntlWrapper });

    expect(container.querySelector(".animate-pulse")).toBeTruthy();
  });

  it("shows the plain thumbnail otherwise", () => {
    linkStatus.pending = false;
    const { container } = render(<VideoCard video={video} />, { wrapper: IntlWrapper });

    expect(container.querySelector(".animate-pulse")).toBeNull();
  });
});
