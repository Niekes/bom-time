// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/lib/i18n/test-intl";

const { push, signIn } = vi.hoisted(() => ({
  push: vi.fn<(path: string) => void>(),
  signIn: vi.fn<() => Promise<{ error: { message?: string } | null }>>(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/auth-client", () => ({ authClient: { signIn: { passkey: signIn } } }));
const signUp = vi.hoisted(() => ({ open: false }));
vi.mock("@/lib/auth/sign-up", () => ({ isSignUpOpen: () => signUp.open }));

const { default: SignInPage } = await import("@/app/sign-in/page");

const SUBMIT = "Mit Passkey anmelden";
const FAILED = "Anmeldung fehlgeschlagen. Bitte versuche es noch einmal.";
const queryClient = new QueryClient();
const renderPage = (signUpOpen = false) => {
  signUp.open = signUpOpen;
  return render(<SignInPage />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>
        <IntlWrapper>{children}</IntlWrapper>
      </QueryClientProvider>
    ),
  });
};

const submitButton = () => screen.getByRole<HTMLButtonElement>("button", { name: SUBMIT });

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/sign-in?next=/dashboard/x");
});

describe("SignInPage", () => {
  it("signs in with a passkey and returns to the requested page", async () => {
    signIn.mockResolvedValue({ error: null });
    queryClient.setQueryData(["previous-user"], "their data");
    renderPage();

    fireEvent.click(submitButton());

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/dashboard/x");
    });
    expect(queryClient.getQueryCache().getAll()).toEqual([]);
  });

  it("asks for no email or password", () => {
    renderPage();

    expect(screen.getByRole("heading").textContent).toBe("Anmelden");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("shows the logo over the motto, naming the page for screen readers only", () => {
    const { container } = renderPage();

    expect(screen.getByRole("heading", { name: "Anmelden" }).className).toMatch(/\bsr-only\b/);
    expect(screen.getByText("Bom Time – para sempre")).toBeTruthy();
    const logo = container.querySelector("img");
    expect(logo?.getAttribute("alt")).toBe("");
    expect(logo?.getAttribute("loading")).not.toBe("lazy");
  });

  it("links to sign-up only while it is open", () => {
    const { unmount } = renderPage();
    expect(screen.queryByRole("link")).toBeNull();
    unmount();

    renderPage(true);
    expect(screen.getByRole("link", { name: "Neu hier? Registrieren" }).getAttribute("href")).toBe(
      "/sign-up",
    );
  });
});

describe("SignInPage when the ceremony fails or is still running", () => {
  it("shows a translated error and re-enables the button when sign-in fails or throws", async () => {
    signIn.mockRejectedValue(new TypeError("Failed to fetch"));
    renderPage();

    fireEvent.click(submitButton());

    expect((await screen.findByRole("alert")).textContent).toBe(FAILED);
    expect(push).not.toHaveBeenCalled();
    expect(submitButton().disabled).toBe(false);
  });

  it("keeps the button disabled until it navigates, so a double click starts one ceremony", async () => {
    let finish = (_value: { error: null }) => {};
    signIn.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    renderPage();

    fireEvent.click(submitButton());
    fireEvent.click(submitButton());
    finish({ error: null });

    await waitFor(() => {
      expect(push).toHaveBeenCalled();
    });
    expect(signIn).toHaveBeenCalledTimes(1);
  });
});
