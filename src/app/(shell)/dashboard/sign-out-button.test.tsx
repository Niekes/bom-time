// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/lib/i18n/test-intl";

const { push, signOut, stop, setReading } = vi.hoisted(() => ({
  push: vi.fn<(path: string) => void>(),
  signOut: vi.fn<() => Promise<unknown>>(),
  stop: vi.fn<() => void>(),
  setReading: vi.fn<(value: unknown) => void>(),
}));
vi.mock("ahooks", () => ({ useLocalStorageState: () => [{}, setReading] }));
vi.mock("@/features/music/components/playing", () => ({ usePlaying: () => ({ stop }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/auth-client", () => ({ authClient: { signOut } }));

const { SignOutButton } = await import("@/app/(shell)/dashboard/sign-out-button");

const clickSignOutWithCachedData = () => {
  const queryClient = new QueryClient();
  queryClient.setQueryData(["private"], [{ id: 1, text: "private" }]);
  render(
    <QueryClientProvider client={queryClient}>
      <IntlWrapper>
        <SignOutButton />
      </IntlWrapper>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Abmelden" }));
  return queryClient;
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("SignOutButton", () => {
  it("signs out, drops the cached data and the saved Weather, stops Playing and goes to sign-in", async () => {
    signOut.mockResolvedValue({ data: { success: true }, error: null });

    const queryClient = clickSignOutWithCachedData();

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/sign-in");
    });
    expect(signOut).toHaveBeenCalledOnce();
    expect(queryClient.getQueryData(["private"])).toBeUndefined();
    expect(stop).toHaveBeenCalledOnce();
    expect(setReading).toHaveBeenCalledWith(undefined);
  });

  it.each([
    ["the server answers with an error", () => Promise.resolve({ data: null, error: {} })],
    ["the network is down", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("stays put and says so when %s", async (_case, failure) => {
    signOut.mockImplementation(failure);

    const queryClient = clickSignOutWithCachedData();

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Abmelden fehlgeschlagen. Du bist noch angemeldet.",
    );
    expect(push).not.toHaveBeenCalled();
    expect(stop).not.toHaveBeenCalled();
    expect(queryClient.getQueryData(["private"])).toHaveLength(1);
    expect(setReading).not.toHaveBeenCalled();
  });
});
