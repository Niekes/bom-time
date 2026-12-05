// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import ErrorPage from "@/app/error";
import GlobalError from "@/app/global-error";
import NotFoundPage from "@/app/not-found";
import { IntlWrapper } from "@/lib/i18n/test-intl";

describe("error pages", () => {
  it.each([
    ["error", ErrorPage],
    ["global-error", GlobalError],
  ])("%s retries on click", (_name, Page) => {
    const retry = vi.fn<() => void>();
    render(<Page retry={retry} />, { wrapper: IntlWrapper });

    fireEvent.click(screen.getByRole("button", { name: "Erneut versuchen" }));

    expect(retry).toHaveBeenCalledOnce();
  });

  it("global-error brings its own messages and title", () => {
    render(<GlobalError retry={() => undefined} />);

    expect(screen.getByRole("heading").textContent).toBe("Etwas ist schiefgelaufen");
    expect(document.title).toBe("Etwas ist schiefgelaufen");
  });

  it("not-found links home", () => {
    render(<NotFoundPage />, { wrapper: IntlWrapper });

    expect(screen.getByRole("link", { name: "Zur Startseite" }).getAttribute("href")).toBe("/");
  });
});
