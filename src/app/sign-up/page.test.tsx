// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/lib/i18n/test-intl";

const { push, addPasskey } = vi.hoisted(() => ({
  push: vi.fn<(path: string) => void>(),
  addPasskey: vi.fn<(input: unknown) => Promise<{ error: { message?: string } | null }>>(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/lib/auth-client", () => ({ authClient: { passkey: { addPasskey } } }));
const signUp = vi.hoisted(() => ({ open: true }));
vi.mock("@/lib/auth/sign-up", () => ({ isSignUpOpen: () => signUp.open }));

const { default: SignUpPage } = await import("@/app/sign-up/page");

const renderPage = () =>
  render(<SignUpPage />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={new QueryClient()}>
        <IntlWrapper>{children}</IntlWrapper>
      </QueryClientProvider>
    ),
  });

const submit = () => {
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Anna" } });
  fireEvent.change(screen.getByLabelText("E-Mail"), { target: { value: "anna@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Mit Passkey registrieren" }));
};

beforeEach(() => {
  vi.clearAllMocks();
  signUp.open = true;
});

describe("SignUpPage", () => {
  it("does not exist while sign-up is closed", () => {
    signUp.open = false;

    expect(renderPage).toThrow("NEXT_NOT_FOUND");
  });

  it("registers a first passkey with the name and email, signs in and opens the dashboard", async () => {
    addPasskey.mockResolvedValue({ error: null });
    renderPage();

    submit();

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/dashboard");
    });
    expect(addPasskey).toHaveBeenCalledWith({
      context: JSON.stringify({ name: "Anna", email: "anna@example.com" }),
      createSession: true,
    });
  });

  it("shows a translated error and keeps what the user typed", async () => {
    addPasskey.mockRejectedValue(new TypeError("Failed to fetch"));
    renderPage();

    submit();

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Registrierung fehlgeschlagen. Ist die E-Mail schon vergeben?",
    );
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByLabelText<HTMLInputElement>("E-Mail").value).toBe("anna@example.com");
  });
});
