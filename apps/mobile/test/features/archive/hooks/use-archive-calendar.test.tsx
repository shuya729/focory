// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useArchiveCalendar } from "@/features/archive/hooks/use-archive-calendar";

const mocks = vi.hoisted(() => ({
  useLiveQuery: vi.fn(),
  selectRecords: vi.fn(),
  toast: vi.fn(),
}));
vi.mock("drizzle-orm/expo-sqlite", () => ({
  useLiveQuery: mocks.useLiveQuery,
}));
vi.mock("@/features/archive/archive-repository", () => ({
  archiveRepository: { selectRecords: mocks.selectRecords },
}));
vi.mock("@/lib/toast", () => ({ showErrorToast: mocks.toast }));

const liveRecords = (data: { startAt: Date; endAt: Date }[] | undefined) =>
  mocks.useLiveQuery.mockReturnValue({ data, error: undefined });

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 9, 7));
  liveRecords(undefined);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
it("記録のクエリを購読し、初期3か月に取得した記録の合計を反映する", () => {
  const query = {};
  mocks.selectRecords.mockReturnValue(query);
  const { result, rerender } = renderHook(() => useArchiveCalendar());
  expect(mocks.useLiveQuery).toHaveBeenCalledWith(query);
  expect(result.current.archiveMonths).toHaveLength(3);
  liveRecords([
    { startAt: new Date(2026, 9, 2, 10), endAt: new Date(2026, 9, 2, 10, 20) },
  ]);
  rerender();
  expect(result.current.archiveMonths[0]?.totalSeconds).toBe(1200);
  expect(mocks.toast).not.toHaveBeenCalled();
});
it("追加表示で月数を3増やし、既存データで集計する", () => {
  liveRecords([
    { startAt: new Date(2026, 9, 2, 10), endAt: new Date(2026, 9, 2, 11) },
  ]);
  const { result } = renderHook(() => useArchiveCalendar());
  act(() => result.current.loadMoreMonths());
  expect(result.current.archiveMonths).toHaveLength(6);
  expect(result.current.archiveMonths[0]?.totalSeconds).toBe(3600);
});
it("読み込みの失敗を一度だけ通知する", () => {
  mocks.useLiveQuery.mockReturnValue({ data: [], error: new Error("failed") });
  const { rerender } = renderHook(() => useArchiveCalendar());
  rerender();
  expect(mocks.toast).toHaveBeenCalledExactlyOnceWith(
    "過去の記録の読み込みに失敗しました"
  );
});
