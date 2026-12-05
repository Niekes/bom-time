// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { AppSkeleton } from "@/components/app-skeleton";

describe("AppSkeleton", () => {
  it("is hidden from screen readers and keeps its size classes", () => {
    const { container } = render(<AppSkeleton className="h-4" />);
    const box = container.firstElementChild;

    expect(box?.getAttribute("aria-hidden")).toBe("true");
    expect(box?.className).toContain("h-4");
  });
});
