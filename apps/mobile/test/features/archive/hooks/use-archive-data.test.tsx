// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useArchiveData } from "@/features/archive/hooks/use-archive-data";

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
beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(() => {
  cleanup();
});
it("記録のクエリを購読し、取得した記録を返す", () => {
  const query = {};
  const records = [
    { startAt: new Date(2026, 9, 1, 10), endAt: new Date(2026, 9, 1, 11) },
  ];
  mocks.selectRecords.mockReturnValue(query);
  mocks.useLiveQuery.mockReturnValue({ data: records, error: undefined });
  const { result } = renderHook(() => useArchiveData());
  expect(mocks.useLiveQuery).toHaveBeenCalledWith(query);
  expect(result.current.data).toEqual(records);
  expect(mocks.toast).not.toHaveBeenCalled();
});
it("読み込みの失敗を一度だけ通知する", () => {
  const error = new Error("Read failed");
  mocks.useLiveQuery.mockReturnValue({ data: [], error });
  const { rerender } = renderHook(() => useArchiveData());
  rerender();
  expect(mocks.toast).toHaveBeenCalledExactlyOnceWith(
    "過去の記録の読み込みに失敗しました"
  );
});
