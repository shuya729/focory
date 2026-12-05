// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useTimerDurationEditor } from "@/features/timer/hooks/use-timer-duration-editor";
import { useTimerPreferencesStore } from "@/features/timer/stores/timer-preferences-store";
import { useTimerStore } from "@/features/timer/stores/timer-store";

const changeDuration = vi.hoisted(() => vi.fn());
vi.mock("@/features/timer/timer-repository", () => ({ timerRepository: {} }));
vi.mock("@/features/timer/stores/timer-message-store", () => ({}));
vi.mock("@/features/sync/sync-archives", () => ({}));
vi.mock("@/lib/toast", () => ({}));

beforeEach(() => {
  vi.resetAllMocks();
  useTimerPreferencesStore.setState({ durationSeconds: 600 });
  useTimerStore.setState({ changeDuration });
});
afterEach(cleanup);
it("保存済みの設定値を表示し、編集済みの値は上書きしない", () => {
  const { result } = renderHook(() => useTimerDurationEditor());
  expect(result.current.selectedMinutes).toBe(10);
  act(() => result.current.setSelectedMinutes(15));
  act(() => useTimerPreferencesStore.setState({ durationSeconds: 1200 }));
  expect(result.current.selectedMinutes).toBe(15);
});
it("分と秒の編集を秒数にして保存する", () => {
  const { result } = renderHook(() => useTimerDurationEditor());
  act(() => {
    result.current.setSelectedMinutes(2);
    result.current.setSelectedSeconds(5);
  });
  act(() => result.current.saveSelectedDuration());
  expect(changeDuration).toHaveBeenCalledWith(125);
});
it("0秒なら保存できない状態にする", () => {
  const { result } = renderHook(() => useTimerDurationEditor());
  act(() => {
    result.current.setSelectedMinutes(0);
    result.current.setSelectedSeconds(0);
  });
  expect(result.current.isSaveDisabled).toBe(true);
});
