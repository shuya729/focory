// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TIMER_KEEP_AWAKE_TAG } from "@/features/timer/constants";
import { useTimerRuntime } from "@/features/timer/hooks/use-timer-runtime";
import { useTimerStore } from "@/features/timer/stores/timer-store";
import type { TimerState } from "@/features/timer/types";

const mocks = vi.hoisted(() => ({
  listeners: new Set<(state: string) => void>(),
  activate: vi.fn(),
  deactivate: vi.fn(),
  restore: vi.fn(),
  tick: vi.fn(),
  pause: vi.fn(),
  toast: vi.fn(),
}));
vi.mock("react-native", () => ({
  AppState: {
    addEventListener: (_event: string, listener: (state: string) => void) => {
      mocks.listeners.add(listener);
      return { remove: () => mocks.listeners.delete(listener) };
    },
  },
}));
vi.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: mocks.activate,
  deactivateKeepAwake: mocks.deactivate,
}));
vi.mock("@/lib/kv/client", () => ({ getKVItem: () => null }));
vi.mock("@/features/timer/timer-repository", () => ({ timerRepository: {} }));
vi.mock("@/features/timer/stores/timer-message-store", () => ({}));
vi.mock("@/lib/toast", () => ({ showErrorToast: mocks.toast }));

const NOW = new Date("2026-01-01T00:00:00.000Z");
const RUNNING_TIMER: TimerState = {
  status: "running",
  archiveId: "archive",
  durationSeconds: 600,
  endsAt: NOW.getTime() + 600_000,
  hasFinishFailed: false,
  remainingSeconds: 600,
  timerId: "timer",
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ now: NOW });
  mocks.listeners.clear();
  mocks.activate.mockResolvedValue(undefined);
  mocks.deactivate.mockResolvedValue(undefined);
  useTimerStore.setState({
    timer: { status: "idle", durationSeconds: 600 },
    restore: mocks.restore,
    tick: mocks.tick,
    pause: mocks.pause,
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("マウント時に保存したタイマーを復元する", () => {
  renderHook(() => useTimerRuntime());
  expect(mocks.restore).toHaveBeenCalledTimes(1);
});
it("実行中だけ現在時刻で tick する", () => {
  renderHook(() => useTimerRuntime());
  act(() => vi.advanceTimersByTime(1000));
  expect(mocks.tick).not.toHaveBeenCalled();
  act(() => useTimerStore.setState({ timer: RUNNING_TIMER }));
  act(() => vi.advanceTimersByTime(250));
  expect(mocks.tick).toHaveBeenCalledWith(NOW.getTime() + 1250);
});
it("実行中だけスリープ抑止し、停止とアンマウントで解除・購読解除する", () => {
  const { unmount } = renderHook(() => useTimerRuntime());
  expect(mocks.activate).not.toHaveBeenCalled();
  act(() => useTimerStore.setState({ timer: RUNNING_TIMER }));
  expect(mocks.activate).toHaveBeenCalledWith(TIMER_KEEP_AWAKE_TAG);
  act(() =>
    useTimerStore.setState({ timer: { status: "idle", durationSeconds: 600 } })
  );
  expect(mocks.deactivate).toHaveBeenCalledWith(TIMER_KEEP_AWAKE_TAG);
  unmount();
  expect(mocks.listeners.size).toBe(0);
});
it("バックグラウンドへの移行でメッセージ失敗の通知を抑制して一時停止する", () => {
  renderHook(() => useTimerRuntime());
  act(() => {
    for (const listener of mocks.listeners) {
      listener("inactive");
      listener("background");
    }
  });
  expect(mocks.pause).toHaveBeenCalledExactlyOnceWith({
    isMessageFailureFeedbackEnabled: false,
  });
});
it.each([
  "activate",
  "deactivate",
] as const)("%s の失敗を通知する", async (operation) => {
  mocks[operation].mockRejectedValue(new Error("SDK failed"));
  useTimerStore.setState({ timer: RUNNING_TIMER });
  const { unmount } = renderHook(() => useTimerRuntime());
  if (operation === "deactivate") {
    unmount();
  }
  await vi.waitFor(() =>
    expect(mocks.toast).toHaveBeenCalledWith(
      operation === "activate"
        ? "画面スリープの抑止に失敗しました"
        : "画面スリープの解除に失敗しました"
    )
  );
});
