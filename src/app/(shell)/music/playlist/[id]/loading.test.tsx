// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import Loading from "@/app/(shell)/music/playlist/[id]/loading";
import { IntlWrapper } from "@/features/music/utils/test-intl";

vi.mock("next/navigation", () => ({ useRouter: vi.fn<() => object>() }));

describe("Playlist loading", () => {
  it("says it is loading, with the ‹ back right away", () => {
    render(<Loading />, { wrapper: IntlWrapper });

    // The title is a placeholder until the name is known
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByRole("button", { name: "Zurück" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("Wird geladen …");
  });
});
