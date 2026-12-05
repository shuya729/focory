import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useTimerPreferencesStore } from "@/features/timer/stores/timer-preferences-store";
import {
  selectDisplaySeconds,
  useTimerStore,
} from "@/features/timer/stores/timer-store";
import type { StoredTimer } from "@/features/timer/types";

const mocks = vi.hoisted(() => ({
  latestTimer: undefined as StoredTimer | undefined,
  findLatestTimer: vi.fn(),
  startSession: vi.fn(),
  restartSession: vi.fn(),
  pauseSession: vi.fn(),
  finishSession: vi.fn(),
  resetTimer: vi.fn(),
  save: vi.fn(),
  request: vi.fn(),
  clear: vi.fn(),
  toast: vi.fn(),
  syncArchives: vi.fn(),
  id: vi.fn(),
}));
vi.mock("uuid", () => ({ v7: mocks.id }));
vi.mock("@/features/timer/timer-repository", () => ({
  timerRepository: {
    findLatestTimer: mocks.findLatestTimer,
    startSession: mocks.startSession,
    restartSession: mocks.restartSession,
    pauseSession: mocks.pauseSession,
    finishSession: mocks.finishSession,
    resetTimer: mocks.resetTimer,
  },
}));
vi.mock("@/features/timer/stores/timer-message-store", () => ({
  useTimerMessageStore: {
    getState: () => ({ request: mocks.request, clear: mocks.clear }),
  },
}));
vi.mock("@/lib/toast", () => ({ showErrorToast: mocks.toast }));
vi.mock("@/features/sync/sync-archives", () => ({
  syncArchives: mocks.syncArchives,
}));

const NOW = new Date("2026-01-01T00:00:00.000Z");
const fail = () => {
  throw new Error("Storage failed");
};
const timer = () => useTimerStore.getState().timer;
const actions = () => useTimerStore.getState();
const setDurationSetting = (durationSeconds: number) =>
  useTimerPreferencesStore.setState({
    durationSeconds,
    setDurationSeconds: mocks.save,
  });

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ now: NOW });
  useTimerStore.setState({ timer: { status: "restoring" } });
  setDurationSetting(600);
  mocks.latestTimer = undefined;
  mocks.findLatestTimer.mockImplementation(() => mocks.latestTimer);
  // start は archiveId、timerId の順に ID を作る
  mocks.id.mockReturnValueOnce("archive").mockReturnValueOnce("timer");
});
afterEach(() => {
  vi.useRealTimers();
});

const restoreAndStart = () => {
  actions().restore();
  actions().start();
};

it("未完了のタイマーを一時停止状態で復元し、復元後の再実行では状態を変えない", () => {
  mocks.latestTimer = {
    id: "timer",
    durationSeconds: 600,
    elapsedSeconds: 200,
  };
  actions().restore();
  mocks.latestTimer = undefined;
  actions().restore();
  expect(timer()).toEqual({
    status: "paused",
    durationSeconds: 600,
    remainingSeconds: 400,
    timerId: "timer",
  });
});
it("復元したタイマーの時間が設定と違えば設定を保存する", () => {
  mocks.latestTimer = {
    id: "timer",
    durationSeconds: 900,
    elapsedSeconds: 300,
  };
  actions().restore();
  expect(mocks.save).toHaveBeenCalledWith(900);
});
it("開始すると記録を作り、start メッセージを要求する", () => {
  restoreAndStart();
  expect(mocks.startSession).toHaveBeenCalledWith({
    timerId: "timer",
    archiveId: "archive",
    durationSeconds: 600,
    startedAt: NOW,
  });
  expect(timer()).toMatchObject({
    status: "running",
    endsAt: NOW.getTime() + 600_000,
  });
  expect(mocks.request).toHaveBeenCalledWith({
    timerId: "timer",
    type: "start",
    durationSeconds: 600,
    elapsedSeconds: 0,
  });
});
it("開始の保存に失敗したら待機状態のままエラーを通知する", () => {
  mocks.startSession.mockImplementation(fail);
  restoreAndStart();
  expect(timer()).toEqual({ status: "idle", durationSeconds: 600 });
  expect(mocks.toast).toHaveBeenCalledWith("タイマーの開始に失敗しました");
  expect(mocks.request).not.toHaveBeenCalled();
});
it("一時停止中のタイマーを再開すると同じタイマーで restart メッセージを要求する", () => {
  mocks.latestTimer = {
    id: "timer",
    durationSeconds: 600,
    elapsedSeconds: 200,
  };
  restoreAndStart();
  expect(mocks.restartSession).toHaveBeenCalledWith({
    timerId: "timer",
    archiveId: "archive",
    restartedAt: NOW,
  });
  expect(timer()).toMatchObject({
    status: "running",
    timerId: "timer",
    archiveId: "archive",
    remainingSeconds: 400,
  });
  expect(mocks.request).toHaveBeenCalledWith(
    expect.objectContaining({ type: "restart", elapsedSeconds: 200 })
  );
});
it("tick では残り時間を終了予定時刻から計算する", () => {
  restoreAndStart();
  actions().tick(NOW.getTime() + 10_000);
  expect(timer()).toMatchObject({ remainingSeconds: 590 });
});
it("一時停止すると経過時間を保存して同期し、stop メッセージを要求する", () => {
  restoreAndStart();
  vi.setSystemTime(NOW.getTime() + 150_000);
  actions().pause();
  expect(mocks.pauseSession).toHaveBeenCalledWith({
    timerId: "timer",
    archiveId: "archive",
    elapsedSeconds: 150,
    pausedAt: new Date(NOW.getTime() + 150_000),
  });
  expect(timer()).toMatchObject({ status: "paused", remainingSeconds: 450 });
  expect(mocks.syncArchives).toHaveBeenCalledTimes(1);
  expect(mocks.request).toHaveBeenLastCalledWith({
    timerId: "timer",
    type: "stop",
    durationSeconds: 600,
    elapsedSeconds: 150,
    isMessageFailureFeedbackEnabled: true,
  });
});
it("一時停止の保存に失敗したら実行中のまま、メッセージを要求しない", () => {
  restoreAndStart();
  mocks.request.mockClear();
  mocks.pauseSession.mockImplementation(fail);
  actions().pause();
  expect(timer().status).toBe("running");
  expect(mocks.toast).toHaveBeenCalledWith("タイマーの一時停止に失敗しました");
  expect(mocks.request).not.toHaveBeenCalled();
  expect(mocks.syncArchives).not.toHaveBeenCalled();
});
it("残り 0 秒の tick で一度だけ予定終了時刻で完了を保存して同期し、finish メッセージを要求する", () => {
  setDurationSetting(1);
  restoreAndStart();
  actions().tick(NOW.getTime() + 1500);
  actions().tick(NOW.getTime() + 2000);
  expect(mocks.finishSession).toHaveBeenCalledExactlyOnceWith({
    timerId: "timer",
    archiveId: "archive",
    durationSeconds: 1,
    finishedAt: new Date(NOW.getTime() + 1000),
  });
  expect(timer().status).toBe("finished");
  expect(mocks.syncArchives).toHaveBeenCalledTimes(1);
  expect(mocks.request).toHaveBeenLastCalledWith({
    timerId: "timer",
    type: "finish",
    durationSeconds: 1,
    elapsedSeconds: 1,
  });
});
it("完了の保存に失敗したら完了扱いにせず、自動で再試行しない", () => {
  setDurationSetting(1);
  mocks.finishSession.mockImplementation(fail);
  restoreAndStart();
  actions().tick(NOW.getTime() + 1500);
  actions().tick(NOW.getTime() + 2000);
  expect(mocks.finishSession).toHaveBeenCalledTimes(1);
  expect(timer()).toMatchObject({ status: "running", hasFinishFailed: true });
  expect(mocks.toast).toHaveBeenCalledWith("タイマーの完了処理に失敗しました");
  expect(mocks.syncArchives).not.toHaveBeenCalled();
});
it("終了予定時刻を過ぎてからの一時停止は、一時停止せず予定終了時刻で完了を保存する", () => {
  setDurationSetting(1);
  restoreAndStart();
  vi.setSystemTime(NOW.getTime() + 1100);
  actions().pause();
  expect(mocks.pauseSession).not.toHaveBeenCalled();
  expect(mocks.finishSession).toHaveBeenCalledExactlyOnceWith({
    timerId: "timer",
    archiveId: "archive",
    durationSeconds: 1,
    finishedAt: new Date(NOW.getTime() + 1000),
  });
  expect(timer().status).toBe("finished");
  expect(mocks.request).toHaveBeenLastCalledWith(
    expect.objectContaining({ type: "finish" })
  );
});
it("完了の保存に失敗した後でも、一時停止すると完了の保存をやり直す", () => {
  setDurationSetting(1);
  mocks.finishSession.mockImplementationOnce(fail);
  restoreAndStart();
  actions().tick(NOW.getTime() + 1500);
  vi.setSystemTime(NOW.getTime() + 2000);
  actions().pause();
  expect(mocks.finishSession).toHaveBeenCalledTimes(2);
  expect(timer().status).toBe("finished");
});
it("リセットは同じタイマーを設定時間に戻してメッセージを消す", () => {
  mocks.latestTimer = {
    id: "timer",
    durationSeconds: 600,
    elapsedSeconds: 200,
  };
  actions().restore();
  actions().reset();
  expect(mocks.resetTimer).toHaveBeenCalledWith({
    timerId: "timer",
    durationSeconds: 600,
  });
  expect(timer()).toMatchObject({ status: "paused", remainingSeconds: 600 });
  expect(mocks.clear).toHaveBeenCalledTimes(1);
});
it("待機中のリセットは最新のタイマーを対象にする", () => {
  actions().restore();
  mocks.latestTimer = { id: "old", durationSeconds: 600, elapsedSeconds: 600 };
  actions().reset();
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
  actions().restore();
  actions().reset();
  expect(timer()).toMatchObject({ remainingSeconds: 400 });
  expect(mocks.clear).not.toHaveBeenCalled();
});
it("時間設定を変えると停止中の表示を更新してメッセージを消す", () => {
  actions().restore();
  actions().changeDuration(900);
  expect(mocks.save).toHaveBeenCalledWith(900);
  expect(timer()).toEqual({ status: "idle", durationSeconds: 900 });
  expect(mocks.clear).toHaveBeenCalledTimes(1);
});
it("0 秒の時間設定は保存も反映もしない", () => {
  actions().restore();
  actions().changeDuration(0);
  expect(mocks.save).not.toHaveBeenCalled();
  expect(timer()).toEqual({ status: "idle", durationSeconds: 600 });
});
it("実行中の時間設定変更は現在のタイマーを変更しない", () => {
  restoreAndStart();
  actions().changeDuration(900);
  expect(mocks.save).toHaveBeenCalledWith(900);
  expect(timer()).toMatchObject({ status: "running", durationSeconds: 600 });
  expect(mocks.clear).not.toHaveBeenCalled();
});
it.each([
  [{ status: "restoring" }, 0],
  [{ status: "idle", durationSeconds: 600 }, 600],
  [
    {
      status: "paused",
      durationSeconds: 600,
      remainingSeconds: 120,
      timerId: "timer",
    },
    120,
  ],
  [{ status: "finished", durationSeconds: 600, timerId: "timer" }, 0],
] as const)("表示する秒数は状態に応じて決まる (%o)", (timer, expected) => {
  useTimerStore.setState({ timer });
  expect(selectDisplaySeconds(useTimerStore.getState())).toBe(expected);
});
it("記録を消したら停止中のタイマーを手放し、メッセージを消す", () => {
  mocks.latestTimer = {
    id: "timer",
    durationSeconds: 300,
    elapsedSeconds: 100,
  };
  actions().restore();
  mocks.clear.mockClear();

  actions().discard();

  expect(timer()).toEqual({ status: "idle", durationSeconds: 600 });
  expect(mocks.clear).toHaveBeenCalledTimes(1);
});
