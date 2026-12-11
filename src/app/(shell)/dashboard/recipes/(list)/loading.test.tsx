// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/lib/i18n/test-intl";
import { germanTranslations } from "@/lib/i18n/test-translations";

vi.mock("next-intl/server", () => ({ getTranslations: germanTranslations }));

const { default: Loading } = await import("@/app/(shell)/dashboard/recipes/(list)/loading");

describe("Recipes loading", () => {
  it("shows the title at once and says the list is loading", async () => {
    render(await Loading(), { wrapper: IntlWrapper });

    expect(screen.getByRole("heading").textContent).toBe("Rezepte");
    expect(screen.getByRole("status").textContent).toBe("Wird geladen …");
  });
});
