// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/lib/i18n/test-intl";

type Result = Promise<{ error: { message?: string } | null }>;
const { push, signIn, sendCode, signInWithCode } = vi.hoisted(() => ({
  push: vi.fn<(path: string) => void>(),
  signIn: vi.fn<() => Result>(),
  sendCode: vi.fn<(input: { email: string; type: string }) => Result>(),
  signInWithCode: vi.fn<(input: { email: string; otp: string }) => Result>(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/auth-client", () => ({
  authClient: {
    signIn: { passkey: signIn, emailOtp: signInWithCode },
    emailOtp: { sendVerificationOtp: sendCode },
  },
}));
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

  it("asks for no email until Email Sign-in is chosen, and never for a password", () => {
    renderPage();

    expect(screen.getByRole("heading").textContent).toBe("Anmelden");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual([
      SUBMIT,
      "Mit E-Mail anmelden",
    ]);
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

const chooseEmail = (email: string) => {
  fireEvent.click(screen.getByRole("button", { name: "Mit E-Mail anmelden" }));
  fireEvent.change(screen.getByLabelText("E-Mail"), { target: { value: email } });
  fireEvent.click(screen.getByRole("button", { name: "Code senden" }));
};

describe("SignInPage by email", () => {
  it("sends a code to the address, then signs in with it and returns to the requested page", async () => {
    sendCode.mockResolvedValue({ error: null });
    signInWithCode.mockResolvedValue({ error: null });
    renderPage();

    chooseEmail("anna@niekes.com");
    fireEvent.change(await screen.findByLabelText("Code aus der E-Mail"), {
      target: { value: "123456" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Anmelden" }));

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/dashboard/x");
    });
    expect(sendCode).toHaveBeenCalledWith({ email: "anna@niekes.com", type: "sign-in" });
    expect(signInWithCode).toHaveBeenCalledWith({ email: "anna@niekes.com", otp: "123456" });
  });

  it("says so when the server refuses an address off the household's domain", async () => {
    sendCode.mockResolvedValue({ error: { message: "Foreign email" } });
    renderPage();

    chooseEmail("anna@example.com");

    expect((await screen.findByRole("alert")).textContent).toBe("Nur Adressen auf @niekes.com.");
    expect(screen.queryByLabelText("Code aus der E-Mail")).toBeNull();
  });

  it("shows the translated error and keeps the code field when the code is wrong", async () => {
    sendCode.mockResolvedValue({ error: null });
    signInWithCode.mockResolvedValue({ error: { message: "Invalid OTP" } });
    renderPage();

    chooseEmail("anna@niekes.com");
    fireEvent.change(await screen.findByLabelText("Code aus der E-Mail"), {
      target: { value: "000000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Anmelden" }));

    expect((await screen.findByRole("alert")).textContent).toBe(FAILED);
    expect(screen.getByLabelText("Code aus der E-Mail")).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
  });
});
