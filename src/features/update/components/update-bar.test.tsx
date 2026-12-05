// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/lib/i18n/test-intl";

const { useUpdate } = vi.hoisted(() => ({
  useUpdate: vi.fn<(build: string | undefined) => (() => void) | null>(),
}));
vi.mock("@/features/update/hooks/use-update", () => ({ useUpdate }));

const { UpdateBar } = await import("./update-bar");

describe("UpdateBar", () => {
  it("shows nothing while there is no Update to offer", () => {
    useUpdate.mockReturnValue(null);
    render(<UpdateBar build="b1" />, { wrapper: IntlWrapper });

    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("applies the offered Update on click", () => {
    const apply = vi.fn<() => void>();
    useUpdate.mockReturnValue(apply);
    render(<UpdateBar build="b1" />, { wrapper: IntlWrapper });

    fireEvent.click(screen.getByRole("button", { name: "Aktualisieren" }));
    expect(apply).toHaveBeenCalledOnce();
    expect(useUpdate).toHaveBeenCalledWith("b1");
  });
});
