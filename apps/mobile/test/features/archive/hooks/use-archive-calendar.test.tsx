// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useArchiveCalendar } from "@/features/archive/hooks/use-archive-calendar";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 9, 7, 12));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
it("今月から過去3か月分の月初を新しい順に返す", () => {
  const { result } = renderHook(() => useArchiveCalendar());
  expect(result.current.monthStarts).toEqual([
    new Date(2026, 9, 1),
    new Date(2026, 8, 1),
    new Date(2026, 7, 1),
  ]);
});
it("再描画しても同じ月初の参照を保つ", () => {
  const { result, rerender } = renderHook(() => useArchiveCalendar());
  const [first] = result.current.monthStarts;
  rerender();
  expect(result.current.monthStarts[0]).toBe(first);
});
it("追加表示で月数を3増やす", () => {
  const { result } = renderHook(() => useArchiveCalendar());
  act(() => result.current.loadMoreMonths());
  expect(result.current.monthStarts).toHaveLength(6);
  expect(result.current.monthStarts[5]).toEqual(new Date(2026, 4, 1));
});
