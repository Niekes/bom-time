// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { default as MusicPage } from "@/app/music/page";
import { IntlWrapper } from "@/features/music/utils/test-intl";

describe("MusicPage", () => {
  it("shows the Music title", () => {
    render(<MusicPage />, { wrapper: IntlWrapper });

    expect(screen.getByRole("heading").textContent).toBe("Musik");
  });
});
