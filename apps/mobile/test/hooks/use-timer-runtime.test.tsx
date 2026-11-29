// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useTimerRuntime } from "@/hooks/use-timer-runtime";
import type { StoredTimer } from "@/types/timer";

interface Callbacks<T> {
  onSuccess?: (value: T) => void;
  onError?: () => void;
}
const mocks = vi.hoisted(() => ({
  duration: { isPending: false, data: 600 as number | undefined },
  isSaving: false,
  latestTimer: undefined as StoredTimer | undefined,
  findLatestTimer: vi.fn(),
  startSession: vi.fn(),
  restartSession: vi.fn(),
  pauseSession: vi.fn(),
  finishSession: vi.fn(),
  resetTimer: vi.fn(),
  save: vi.fn<(duration: number, callbacks?: Callbacks<number>) => void>(),
  clear: vi.fn(),
  message: vi.fn(),
  lifecycle: vi.fn(),
  toast: vi.fn(),
}));
vi.mock("@/repositories/timer-repository", () => ({
  timerRepository: {
    findLatestTimer: mocks.findLatestTimer,
    startSession: mocks.startSession,
    restartSession: mocks.restartSession,
    pauseSession: mocks.pauseSession,
    finishSession: mocks.finishSession,
    resetTimer: mocks.resetTimer,
  },
}));
vi.mock("@/hooks/data/use-timer-preference-data", () => ({
  useTimerPreferenceData: () => ({
    query: mocks.duration,
    save: { mutate: mocks.save, isPending: mocks.isSaving },
  }),
}));
vi.mock("@/hooks/use-timer-message", () => ({
  useTimerMessage: () => ({
    clearTimerMessage: mocks.clear,
    queueTimerMessageUpdate: mocks.message,
    timerMessageState: { hasMessage: false, isGenerating: false, message: "" },
  }),
}));
vi.mock("@/hooks/use-timer-lifecycle", () => ({
  useTimerLifecycle: mocks.lifecycle,
}));
vi.mock("@/utils/toast-utils", () => ({ showErrorToast: mocks.toast }));

const NOW = new Date("2026-01-01T00:00:00.000Z");
const fail = () => {
  throw new Error("Storage failed");
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ now: NOW });
  mocks.duration = { isPending: false, data: 600 };
  mocks.isSaving = false;
  mocks.findLatestTimer.mockImplementation(() => mocks.latestTimer);
  mocks.latestTimer = undefined;
  mocks.startSession.mockReturnValue({
    timerId: "timer",
    archiveId: "archive",
  });
  mocks.restartSession.mockReturnValue({ archiveId: "new-archive" });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const renderStarted = () => {
  const rendered = renderHook(() => useTimerRuntime());
  act(() => rendered.result.current.actions.startOrResumeTimer());
  return rendered;
};

it("設定時間の読み込みを待って、未完了のタイマーを一時停止状態で復元する", () => {
  mocks.duration = { isPending: true, data: undefined };
  mocks.latestTimer = {
    id: "timer",
    durationSeconds: 600,
    elapsedSeconds: 200,
  };
  const { result, rerender } = renderHook(() => useTimerRuntime());
  expect(result.current.snapshot.timerState.status).toBe("restoring");
  mocks.duration = { isPending: false, data: 600 };
  rerender();
  expect(result.current.snapshot.timerState).toEqual({
    status: "paused",
    durationSeconds: 600,
    remainingSeconds: 400,
    timerId: "timer",
  });
  expect(mocks.findLatestTimer).toHaveBeenCalledTimes(1);
});
it("復元したタイマーの時間が設定と違えば設定を保存する", () => {
  mocks.latestTimer = {
    id: "timer",
    durationSeconds: 900,
    elapsedSeconds: 300,
  };
  renderHook(() => useTimerRuntime());
  expect(mocks.save).toHaveBeenCalledWith(900);
});
it("開始すると記録を作り、終了予定時刻からカウントダウンして start メッセージを要求する", () => {
  const { result } = renderStarted();
  expect(mocks.startSession).toHaveBeenCalledWith(600, NOW);
  expect(result.current.snapshot.timerState.status).toBe("running");
  expect(mocks.message).toHaveBeenCalledWith({
    timerId: "timer",
    type: "start",
    durationSeconds: 600,
    elapsedSeconds: 0,
  });
  act(() => vi.advanceTimersByTime(2000));
  expect(result.current.snapshot.timerState).toMatchObject({
    remainingSeconds: 598,
  });
});
it("JS の実行が遅れても残り時間は終了予定時刻から計算する", () => {
  const { result } = renderStarted();
  vi.setSystemTime(NOW.getTime() + 10_000);
  act(() => vi.advanceTimersByTime(250));
  expect(result.current.snapshot.timerState).toMatchObject({
    remainingSeconds: 590,
  });
});
it("開始の保存に失敗したら待機状態のままエラーを通知する", () => {
  mocks.startSession.mockImplementation(fail);
  const { result } = renderStarted();
  expect(result.current.snapshot.timerState).toEqual({
    status: "idle",
    durationSeconds: 600,
  });
  expect(mocks.toast).toHaveBeenCalledWith("タイマーの開始に失敗しました");
  expect(mocks.message).not.toHaveBeenCalled();
});
it("一時停止中のタイマーを再開すると同じタイマーで restart メッセージを要求する", () => {
  mocks.latestTimer = {
    id: "timer",
    durationSeconds: 600,
    elapsedSeconds: 200,
  };
  const { result } = renderStarted();
  expect(mocks.restartSession).toHaveBeenCalledWith("timer", NOW);
  expect(result.current.snapshot.timerState).toMatchObject({
    status: "running",
    archiveId: "new-archive",
    remainingSeconds: 400,
  });
  expect(mocks.message).toHaveBeenCalledWith(
    expect.objectContaining({ type: "restart", elapsedSeconds: 200 })
  );
});
it("一時停止すると経過時間を保存し、stop メッセージを要求する", () => {
  const { result } = renderStarted();
  vi.setSystemTime(NOW.getTime() + 150_000);
  act(() => result.current.actions.pauseTimer());
  expect(mocks.pauseSession).toHaveBeenCalledWith({
    timerId: "timer",
    archiveId: "archive",
    elapsedSeconds: 150,
    pausedAt: new Date(NOW.getTime() + 150_000),
  });
  expect(result.current.snapshot.timerState).toMatchObject({
    status: "paused",
    remainingSeconds: 450,
  });
  expect(mocks.message).toHaveBeenLastCalledWith({
    timerId: "timer",
    type: "stop",
    durationSeconds: 600,
    elapsedSeconds: 150,
    isMessageFailureFeedbackEnabled: true,
  });
});
it("一時停止の保存に失敗したら実行中のまま、メッセージを要求しない", () => {
  const { result } = renderStarted();
  mocks.message.mockClear();
  mocks.pauseSession.mockImplementation(fail);
  act(() => result.current.actions.pauseTimer());
  expect(result.current.snapshot.timerState.status).toBe("running");
  expect(mocks.toast).toHaveBeenCalledWith("タイマーの一時停止に失敗しました");
  expect(mocks.message).not.toHaveBeenCalled();
});
it("ライフサイクルからの一時停止ではメッセージ失敗の通知を抑制する", () => {
  renderStarted();
  const pauseForLifecycle = mocks.lifecycle.mock.lastCall?.[1];
  act(() => pauseForLifecycle(false));
  expect(mocks.message).toHaveBeenLastCalledWith(
    expect.objectContaining({
      type: "stop",
      isMessageFailureFeedbackEnabled: false,
    })
  );
});
it("残り 0 秒で一度だけ予定終了時刻で完了を保存し、finish メッセージを要求する", () => {
  mocks.duration = { isPending: false, data: 1 };
  const { result } = renderStarted();
  act(() => vi.advanceTimersByTime(3000));
  expect(mocks.finishSession).toHaveBeenCalledExactlyOnceWith({
    timerId: "timer",
    archiveId: "archive",
    durationSeconds: 1,
    finishedAt: new Date(NOW.getTime() + 1000),
  });
  expect(result.current.snapshot.timerState.status).toBe("finished");
  expect(mocks.message).toHaveBeenLastCalledWith({
    timerId: "timer",
    type: "finish",
    durationSeconds: 1,
    elapsedSeconds: 1,
  });
});
it("完了の保存に失敗したら完了扱いにせず、自動で再試行しない", () => {
  mocks.duration = { isPending: false, data: 1 };
  mocks.finishSession.mockImplementation(fail);
  const { result } = renderStarted();
  act(() => vi.advanceTimersByTime(3000));
  expect(mocks.finishSession).toHaveBeenCalledTimes(1);
  expect(result.current.snapshot.timerState).toMatchObject({
    status: "running",
    hasFinishFailed: true,
  });
  expect(mocks.toast).toHaveBeenCalledWith("タイマーの完了処理に失敗しました");
  expect(mocks.message).toHaveBeenCalledTimes(1);
});
it("リセットは同じタイマーを設定時間に戻してメッセージを消す", () => {
  mocks.latestTimer = {
    id: "timer",
    durationSeconds: 600,
    elapsedSeconds: 200,
  };
  const { result } = renderHook(() => useTimerRuntime());
  act(() => result.current.actions.resetTimer());
  expect(mocks.resetTimer).toHaveBeenCalledWith({
    timerId: "timer",
    durationSeconds: 600,
  });
  expect(result.current.snapshot.timerState).toMatchObject({
    status: "paused",
    remainingSeconds: 600,
  });
  expect(mocks.clear).toHaveBeenCalledTimes(1);
});
it("待機中のリセットは最新のタイマーを対象にする", () => {
  const { result } = renderHook(() => useTimerRuntime());
  mocks.latestTimer = { id: "old", durationSeconds: 600, elapsedSeconds: 600 };
  act(() => result.current.actions.resetTimer());
  expect(mocks.resetTimer).toHaveBeenCalledWith({
    timerId: "old",
    durationSeconds: 600,
  });
});
it("リセットの保存に失敗したら表示とメッセージを維持する", () => {
  mocks.latestTimer = {
    id: "timer",
    durationSeconds: 600,
    elapsedSeconds: 200,
  };
  mocks.resetTimer.mockImplementation(fail);
  const { result } = renderHook(() => useTimerRuntime());
  act(() => result.current.actions.resetTimer());
  expect(result.current.snapshot.timerState).toMatchObject({
    remainingSeconds: 400,
  });
  expect(mocks.clear).not.toHaveBeenCalled();
});
it("時間設定の保存に成功したら停止中の表示を更新して成功を通知する", () => {
  const { result } = renderHook(() => useTimerRuntime());
  const onSuccess = vi.fn();
  act(() => result.current.preference.saveTimerDuration(900, { onSuccess }));
  expect(onSuccess).not.toHaveBeenCalled();
  act(() => mocks.save.mock.calls[0]?.[1]?.onSuccess?.(900));
  expect(result.current.snapshot.timerState).toEqual({
    status: "idle",
    durationSeconds: 900,
  });
  expect(mocks.clear).toHaveBeenCalledTimes(1);
  expect(onSuccess).toHaveBeenCalledTimes(1);
});
it("実行中の時間設定変更は現在のタイマーを変更しない", () => {
  const { result } = renderStarted();
  act(() =>
    result.current.preference.saveTimerDuration(900, { onSuccess: vi.fn() })
  );
  act(() => mocks.save.mock.calls[0]?.[1]?.onSuccess?.(900));
  expect(result.current.snapshot.timerState).toMatchObject({
    status: "running",
    durationSeconds: 600,
  });
  expect(mocks.clear).not.toHaveBeenCalled();
});
