// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useSettingsStore } from "@/features/settings/stores/settings-store";
import { useTimerDurationEditor } from "@/features/timer/hooks/use-timer-duration-editor";
import { useTimerStore } from "@/features/timer/stores/timer-store";

const changeDuration = vi.hoisted(() => vi.fn());
vi.mock("@/lib/kv/client", () => ({ getKVItem: () => null }));
vi.mock("@/features/timer/timer-repository", () => ({ timerRepository: {} }));
vi.mock("@/features/timer/stores/timer-message-store", () => ({}));
vi.mock("@/lib/toast", () => ({}));

beforeEach(() => {
  vi.resetAllMocks();
  useSettingsStore.setState({ timerDurationSeconds: 600 });
  useTimerStore.setState({ changeDuration });
});
afterEach(cleanup);
it("保存済みの設定値を表示し、編集済みの値は上書きしない", () => {
  const { result } = renderHook(() => useTimerDurationEditor());
  expect(result.current.selectedMinutes).toBe(10);
  act(() => result.current.setSelectedMinutes(15));
  act(() => useSettingsStore.setState({ timerDurationSeconds: 1200 }));
  expect(result.current.selectedMinutes).toBe(15);
});
it("分と秒の編集を秒数で保存し、成功したときだけ閉じる", () => {
  const { result } = renderHook(() => useTimerDurationEditor());
  const close = vi.fn();
  act(() => {
    result.current.setSelectedMinutes(2);
    result.current.setSelectedSeconds(5);
  });
  changeDuration.mockReturnValueOnce(false);
  act(() => result.current.saveSelectedDuration(close));
  expect(changeDuration).toHaveBeenCalledWith(125);
  expect(close).not.toHaveBeenCalled();
  changeDuration.mockReturnValueOnce(true);
  act(() => result.current.saveSelectedDuration(close));
  expect(close).toHaveBeenCalledTimes(1);
});
it("0秒の保存は拒否する", () => {
  const { result } = renderHook(() => useTimerDurationEditor());
  act(() => result.current.setSelectedMinutes(0));
  act(() => result.current.saveSelectedDuration(vi.fn()));
  expect(result.current.isSaveDisabled).toBe(true);
  expect(changeDuration).not.toHaveBeenCalled();
});
