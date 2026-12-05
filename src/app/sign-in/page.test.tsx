// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/lib/i18n/test-intl";

const { push, signIn } = vi.hoisted(() => ({
  push: vi.fn<(path: string) => void>(),
  signIn: vi.fn<(input: unknown) => Promise<{ error: { message?: string } | null }>>(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/auth-client", () => ({ authClient: { signIn: { email: signIn } } }));

const { default: SignInPage } = await import("@/app/sign-in/page");

const FAILED = "Anmeldung fehlgeschlagen. Bitte prüfe E-Mail und Passwort.";
const queryClient = new QueryClient();
const renderPage = () =>
  render(<SignInPage />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>
        <IntlWrapper>{children}</IntlWrapper>
      </QueryClientProvider>
    ),
  });

const fill = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const submit = () => {
  fill("E-Mail", "a@example.com");
  fill("Passwort", "password123");
  fireEvent.click(screen.getByRole("button", { name: "Anmelden" }));
};

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/sign-in?next=/dashboard/x");
});

describe("SignInPage", () => {
  it("signs in and returns to the requested page", async () => {
    signIn.mockResolvedValue({ error: null });
    queryClient.setQueryData(["previous-user"], "their data");
    renderPage();

    submit();

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/dashboard/x");
    });
    expect(signIn).toHaveBeenCalledWith({ email: "a@example.com", password: "password123" });
    expect(queryClient.getQueryCache().getAll()).toEqual([]);
  });

  it("offers no way to create an account", () => {
    renderPage();

    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByLabelText("Name")).toBeNull();
  });

  it("shows a translated error and keeps what the user typed", async () => {
    signIn.mockResolvedValue({ error: { message: "Invalid email or password" } });
    renderPage();

    submit();

    expect((await screen.findByRole("alert")).textContent).toBe(FAILED);
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByLabelText<HTMLInputElement>("E-Mail").value).toBe("a@example.com");
  });
});

describe("SignInPage while a request runs", () => {
  it("keeps the submit button disabled until it navigates, so a double click sends one request", async () => {
    let finish = (_value: { error: null }) => {};
    signIn.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    renderPage();

    submit();
    fireEvent.click(screen.getByRole("button", { name: "Anmelden" }));
    finish({ error: null });

    await waitFor(() => {
      expect(push).toHaveBeenCalled();
    });
    expect(signIn).toHaveBeenCalledTimes(1);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Anmelden" }).disabled).toBe(true);
  });
});

describe("SignInPage on a network error", () => {
  it("shows an error and re-enables the button when the request throws", async () => {
    signIn.mockRejectedValue(new TypeError("Failed to fetch"));
    renderPage();

    submit();

    expect((await screen.findByRole("alert")).textContent).toBe(FAILED);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Anmelden" }).disabled).toBe(
      false,
    );
  });
});
