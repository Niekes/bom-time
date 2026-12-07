// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { AppRoot } from "@/components/app-root";

describe("AppRoot", () => {
  it("wraps the app in Konsta's iOS theme with its safe areas", () => {
    render(<AppRoot>page</AppRoot>);

    expect(screen.getByText("page").className).toMatch(/\bk-ios\b.*\bsafe-areas\b/);
  });
});
