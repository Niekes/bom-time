// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { AppToast } from "@/components/app-toast";
import { IntlWrapper } from "@/lib/i18n/test-intl";
import { stubDialog } from "@/lib/test-dialog";

stubDialog();

type Row = { id: string; name?: string; createdAt: Date };
const { list, addPasskey, notify } = vi.hoisted(() => ({
  list: { data: [] as Row[] },
  addPasskey: vi.fn<() => Promise<{ error: { message?: string } | null }>>(),
  notify: vi.fn<(signal: string) => void>(),
}));
vi.mock("@/lib/auth-client", () => ({
  authClient: { useListPasskeys: () => list, passkey: { addPasskey }, $store: { notify } },
}));
const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const { PasskeyList } = await import("./passkey-list");

const ICLOUD = { id: "pk1", name: "iCloud Keychain", createdAt: new Date("2026-12-01T12:00:00Z") };
const UNNAMED = { id: "pk2", createdAt: new Date("2026-12-02T12:00:00Z") };

const renderList = (rows: Row[]) => {
  list.data = rows;
  render(<PasskeyList />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={new QueryClient()}>
        <IntlWrapper>
          {children}
          <AppToast />
        </IntlWrapper>
      </QueryClientProvider>
    ),
  });
};
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PasskeyList", () => {
  it("lists each passkey by name, or as Passkey when its authenticator is unknown", () => {
    renderList([ICLOUD, UNNAMED]);

    expect(screen.getByRole("region", { name: "Passkeys" })).toBeTruthy();
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      expect.stringMatching(/^iCloud Keychain.*Hinzugefügt am/),
      expect.stringMatching(/^Passkey.*Hinzugefügt am/),
      "Passkey hinzufügen",
    ]);
  });

  it("deletes a passkey once confirmed while the user keeps another, then refetches the list", async () => {
    fetchMock.mockResolvedValue(Response.json({ ok: true }));
    renderList([ICLOUD, UNNAMED]);

    fireEvent.click(button("iCloud Keychain löschen"));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(
      screen.getByRole("alertdialog", { name: "Passkey „iCloud Keychain“ löschen?" }),
    ).toBeTruthy();
    fireEvent.click(button("Löschen"));

    await waitFor(() => {
      expect(notify).toHaveBeenCalledWith("$listPasskeys");
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/profile/passkeys/pk1",
      expect.objectContaining({ method: "DELETE" }),
    );
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Passkey gelöscht");
    });
  });

  it("never offers to delete the last passkey", () => {
    renderList([ICLOUD]);

    expect(button("iCloud Keychain löschen").disabled).toBe(true);
    expect(screen.getByText("Deinen letzten Passkey kannst du nicht löschen.")).toBeTruthy();
  });
});

describe("PasskeyList adding", () => {
  it("adds a passkey, and says so when the ceremony fails", async () => {
    addPasskey.mockResolvedValue({ error: { message: "cancelled" } });
    renderList([ICLOUD]);

    fireEvent.click(button("Passkey hinzufügen"));

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Das hat nicht geklappt. Bitte versuche es noch einmal.",
      );
    });
    expect(button("Passkey hinzufügen").disabled).toBe(false);
  });

  it("adds a passkey and says so when the ceremony succeeds", async () => {
    addPasskey.mockResolvedValue({ error: null });
    renderList([ICLOUD]);

    fireEvent.click(button("Passkey hinzufügen"));

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Passkey hinzugefügt");
    });
  });
});
