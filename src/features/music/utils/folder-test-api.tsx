import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { vi } from "vite-plus/test";

import { IntlWrapper } from "@/features/music/utils/test-intl";

export const A = "00000000-0000-4000-8000-00000000000a";
export const B = "00000000-0000-4000-8000-00000000000b";
export const C = "00000000-0000-4000-8000-00000000000c";
// Chill at the top, Deep inside it, Party beside it
export const FOLDERS = [
  { id: A, name: "Chill", parentId: null },
  { id: B, name: "Deep", parentId: A },
  { id: C, name: "Party", parentId: null },
];

/** A fake Music API for folder tests: GET answers from `lists` by URL, every other call { ok }. */
export const stubLibraryApi = (lists: Record<string, unknown>) => {
  const fetchMock = vi.fn<typeof fetch>((url, init) =>
    Promise.resolve(
      Response.json(init?.method ? { ok: true } : lists[url as string], { status: 200 }),
    ),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

export const queryWrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <IntlWrapper>{children}</IntlWrapper>
  </QueryClientProvider>
);
