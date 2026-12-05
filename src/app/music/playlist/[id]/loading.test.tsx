// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import Loading from "@/app/music/playlist/[id]/loading";
import { IntlWrapper } from "@/features/music/utils/test-intl";

describe("Playlist loading", () => {
  it("says it is loading under the Music title", () => {
    render(<Loading />, { wrapper: IntlWrapper });

    expect(screen.getByRole("heading").textContent).toBe("Musik");
    expect(screen.getByRole("status").textContent).toBe("Wird geladen …");
  });
});
