// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useLocalDataOwner } from "@/features/account/hooks/use-local-data-owner";

const mocks = vi.hoisted(() => ({
  user: { id: "user-1", isAnonymous: false } as
    | { id: string; isAnonymous: boolean }
    | undefined,
  claimLocalData: vi.fn(),
}));
vi.mock("@/lib/auth/client", () => ({
  authClient: {
    useSession: () => ({ data: mocks.user ? { user: mocks.user } : null }),
  },
}));
vi.mock("@/features/account/account-actions", () => ({
  claimLocalData: mocks.claimLocalData,
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.user = { id: "user-1", isAnonymous: false };
});
afterEach(cleanup);

it("ユーザーが決まったとき、変わったときに持ち主を確かめる", () => {
  const { rerender } = renderHook(() => useLocalDataOwner());
  rerender();

  expect(mocks.claimLocalData).toHaveBeenCalledTimes(1);
  expect(mocks.claimLocalData).toHaveBeenCalledWith("user-1", false);

  mocks.user = { id: "anonymous-user", isAnonymous: true };
  rerender();

  expect(mocks.claimLocalData).toHaveBeenLastCalledWith("anonymous-user", true);
});

it("セッションがなければ持ち主を確かめない", () => {
  mocks.user = undefined;

  renderHook(() => useLocalDataOwner());

  expect(mocks.claimLocalData).not.toHaveBeenCalled();
});
