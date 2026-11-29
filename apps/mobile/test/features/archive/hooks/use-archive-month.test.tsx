// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useArchiveMonth } from "@/features/archive/hooks/use-archive-month";

const mocks = vi.hoisted(() => ({
  useLiveQuery: vi.fn(),
  selectRecordsInRange: vi.fn(),
  toast: vi.fn(),
}));
vi.mock("drizzle-orm/expo-sqlite", () => ({
  useLiveQuery: mocks.useLiveQuery,
}));
vi.mock("@/features/archive/archive-repository", () => ({
  archiveRepository: { selectRecordsInRange: mocks.selectRecordsInRange },
}));
vi.mock("@/lib/toast", () => ({ showErrorToast: mocks.toast }));

const OCTOBER = new Date(2026, 9, 1);

beforeEach(() => {
  vi.resetAllMocks();
  mocks.useLiveQuery.mockReturnValue({ data: [], error: undefined });
});
afterEach(cleanup);

it("その月の期間のクエリを月初ごとに一度だけ購読する", () => {
  const query = {};
  mocks.selectRecordsInRange.mockReturnValue(query);
  renderHook(() => useArchiveMonth(OCTOBER));
  expect(mocks.selectRecordsInRange).toHaveBeenCalledWith(
    OCTOBER,
    new Date(2026, 10, 1)
  );
  expect(mocks.useLiveQuery).toHaveBeenCalledWith(query, [OCTOBER]);
});
it("取得した記録からその月の合計を集計する", () => {
  mocks.useLiveQuery.mockReturnValue({
    data: [
      {
        startAt: new Date(2026, 8, 30, 23, 30),
        endAt: new Date(2026, 9, 1, 0, 20),
      },
    ],
    error: undefined,
  });
  const { result } = renderHook(() => useArchiveMonth(OCTOBER));
  expect(result.current).toMatchObject({ id: "2026-10", totalSeconds: 1200 });
});
it("読み込みの失敗は月をまたいで1つにまとまる id で通知する", () => {
  mocks.useLiveQuery.mockReturnValue({ data: [], error: new Error("failed") });
  const { rerender } = renderHook(() => useArchiveMonth(OCTOBER));
  rerender();
  expect(mocks.toast).toHaveBeenCalledExactlyOnceWith(
    "過去の記録の読み込みに失敗しました",
    "archive-load-error"
  );
});
