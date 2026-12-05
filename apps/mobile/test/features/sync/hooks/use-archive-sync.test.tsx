// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useArchiveSync } from "@/features/sync/hooks/use-archive-sync";

const mocks = vi.hoisted(() => ({
  userId: "user-1" as string | undefined,
  syncArchives: vi.fn(),
  listeners: new Set<(state: string) => void>(),
}));
vi.mock("react-native", () => ({
  AppState: {
    addEventListener: (_event: string, listener: (state: string) => void) => {
      mocks.listeners.add(listener);
      return { remove: () => mocks.listeners.delete(listener) };
    },
  },
}));
vi.mock("@/lib/auth/client", () => ({
  authClient: {
    useSession: () => ({
      data: mocks.userId ? { user: { id: mocks.userId } } : null,
    }),
  },
}));
vi.mock("@/features/sync/sync-archives", () => ({
  syncArchives: mocks.syncArchives,
}));

const changeAppState = (state: string) => {
  for (const listener of mocks.listeners) {
    listener(state);
  }
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.userId = "user-1";
  mocks.listeners.clear();
});
afterEach(cleanup);

it("ユーザーが決まったとき、変わったときに同期する", () => {
  const { rerender } = renderHook(() => useArchiveSync());
  rerender();

  expect(mocks.syncArchives).toHaveBeenCalledTimes(1);

  mocks.userId = "user-2";
  rerender();

  expect(mocks.syncArchives).toHaveBeenCalledTimes(2);
});

it("セッションがなければ同期しない", () => {
  mocks.userId = undefined;

  renderHook(() => useArchiveSync());

  expect(mocks.syncArchives).not.toHaveBeenCalled();
});

it("前面に戻ったときだけ同期し、外したら監視をやめる", () => {
  const { unmount } = renderHook(() => useArchiveSync());
  mocks.syncArchives.mockClear();

  changeAppState("background");
  changeAppState("active");

  expect(mocks.syncArchives).toHaveBeenCalledTimes(1);

  unmount();

  expect(mocks.listeners.size).toBe(0);
});
