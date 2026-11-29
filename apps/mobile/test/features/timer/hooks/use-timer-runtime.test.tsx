// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useTimerRuntime } from "@/features/timer/hooks/use-timer-runtime";
import { useTimerStore } from "@/features/timer/stores/timer-store";

const mocks = vi.hoisted(() => ({
  restore: vi.fn(),
  tick: vi.fn(),
  pause: vi.fn(),
  lifecycle: vi.fn(),
}));
vi.mock("@/features/timer/hooks/use-timer-lifecycle", () => ({
  useTimerLifecycle: mocks.lifecycle,
}));
vi.mock("@/lib/kv/client", () => ({ getKVItem: () => null }));
vi.mock("@/features/timer/timer-repository", () => ({ timerRepository: {} }));
vi.mock("@/features/timer/stores/timer-message-store", () => ({}));
vi.mock("@/lib/toast", () => ({}));

const NOW = new Date("2026-01-01T00:00:00.000Z");

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ now: NOW });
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
  act(() =>
    useTimerStore.setState({
      timer: {
        status: "running",
        archiveId: "archive",
        durationSeconds: 600,
        endsAt: NOW.getTime() + 600_000,
        hasFinishFailed: false,
        remainingSeconds: 600,
        timerId: "timer",
      },
    })
  );
  act(() => vi.advanceTimersByTime(250));
  expect(mocks.tick).toHaveBeenCalledWith(NOW.getTime() + 1250);
});
it("バックグラウンドでの一時停止ではメッセージ失敗の通知を抑制する", () => {
  renderHook(() => useTimerRuntime());
  const pauseInBackground = mocks.lifecycle.mock.lastCall?.[1];
  pauseInBackground();
  expect(mocks.pause).toHaveBeenCalledWith({
    isMessageFailureFeedbackEnabled: false,
  });
});
