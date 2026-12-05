// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { germanTranslations } from "@/lib/i18n/test-translations";

const { mockGetUser } = vi.hoisted(() => ({ mockGetUser: vi.fn<() => Promise<unknown>>() }));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("next-intl/server", () => ({ getTranslations: germanTranslations }));

const { default: HomePage } = await import("@/app/dashboard/page");

describe("HomePage", () => {
  it("greets the user by name", async () => {
    mockGetUser.mockResolvedValue({ name: "Ana" });

    render(await HomePage());

    expect(screen.getByRole("heading").textContent).toBe("Hallo, Ana!");
  });

  it("still renders if the session vanished mid-request", async () => {
    mockGetUser.mockResolvedValue(null);

    render(await HomePage());

    expect(screen.getByRole("heading").textContent).toBe("Hallo, !");
  });
});
