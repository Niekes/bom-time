// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { AppCard } from "@/components/app-card";

describe("AppCard", () => {
  it("renders its content in Konsta's outlined card, without Konsta's side margin", () => {
    const { container } = render(<AppCard>inhalt</AppCard>);

    expect(screen.getByText("inhalt")).toBeTruthy();
    expect(container.firstElementChild?.className).toMatch(/k-card.*border.*mx-0!/);
  });
});
