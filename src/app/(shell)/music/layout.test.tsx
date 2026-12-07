// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/features/music/utils/test-intl";

vi.mock("next/navigation", () => ({ usePathname: () => "/music" }));

const { default: MusicLayout } = await import("@/app/(shell)/music/layout");

describe("MusicLayout", () => {
  it("leaves the tab bar to the shell, so it stays mounted between Music and Profile", () => {
    render(<MusicLayout>page</MusicLayout>, { wrapper: IntlWrapper });

    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.getByText(/page/)).toBeTruthy();
  });
});
