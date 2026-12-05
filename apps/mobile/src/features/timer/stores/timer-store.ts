import { v7 } from "uuid";
import { create } from "zustand";
import { syncArchives } from "@/features/sync/sync-archives";
import { useTimerMessageStore } from "@/features/timer/stores/timer-message-store";
import { useTimerPreferencesStore } from "@/features/timer/stores/timer-preferences-store";
import { timerReducer } from "@/features/timer/stores/timer-reducer";
import { timerRepository } from "@/features/timer/timer-repository";
import type { StoredTimer, TimerState } from "@/features/timer/types";
import {
  calculateElapsedSeconds,
  clampTimerDurationSeconds,
} from "@/features/timer/utils";
import { showErrorToast } from "@/lib/toast";

interface TimerStore {
  timer: TimerState;
  changeDuration: (durationSeconds: number) => void;
  discard: () => void;
  pause: (options?: { isMessageFailureFeedbackEnabled?: boolean }) => void;
  reset: () => void;
  restore: () => void;
  start: () => void;
  tick: (now: number) => void;
}

export const selectDisplaySeconds = ({ timer }: TimerStore) => {
  switch (timer.status) {
    case "running":
    case "paused":
      return timer.remainingSeconds;
    case "idle":
      return timer.durationSeconds;
    default:
      return 0;
  }
};

const readLatestTimer = (): StoredTimer | null => {
  try {
    return timerRepository.findLatestTimer() ?? null;
  } catch {
    showErrorToast("タイマー状態の読み込みに失敗しました");
    return null;
  }
};

export const useTimerStore = create<TimerStore>()((set, get) => {
  const messages = () => useTimerMessageStore.getState();
  const preferences = () => useTimerPreferencesStore.getState();

  const finish = (
    running: Extract<TimerState, { status: "running" }>,
    finished: Extract<TimerState, { status: "finished" }>
  ) => {
    try {
      // 完了処理が遅れても記録が増えないよう、予定終了時刻で記録する
      timerRepository.finishSession({
        timerId: running.timerId,
        archiveId: running.archiveId,
        durationSeconds: running.durationSeconds,
        finishedAt: new Date(running.endsAt),
      });
    } catch {
      showErrorToast("タイマーの完了処理に失敗しました");
      set({ timer: timerReducer(running, { type: "finishFailed" }) });
      return;
    }
    set({ timer: finished });
    syncArchives();
    messages().request({
      timerId: running.timerId,
      type: "finish",
      durationSeconds: running.durationSeconds,
      elapsedSeconds: running.durationSeconds,
    });
  };

  return {
    timer: { status: "restoring" },
    restore: () => {
      const previous = get().timer;
      const preferredDurationSeconds = preferences().durationSeconds;
      const next = timerReducer(previous, {
        type: "restored",
        timer: readLatestTimer(),
        preferredDurationSeconds,
      });
      if (next === previous) {
        return;
      }
      set({ timer: next });
      if (
        next.status === "paused" &&
        next.durationSeconds !== preferredDurationSeconds
      ) {
        preferences().setDurationSeconds(next.durationSeconds);
      }
    },
    start: () => {
      const previous = get().timer;
      const now = Date.now();
      const next = timerReducer(previous, {
        type: "started",
        archiveId: v7(),
        now,
        timerId: v7(),
      });
      // reducer が遷移を拒否したかの判定。status の比較は型の絞り込みのため
      if (next === previous || next.status !== "running") {
        return;
      }
      const isResuming = previous.status === "paused";
      try {
        if (isResuming) {
          timerRepository.restartSession({
            timerId: next.timerId,
            archiveId: next.archiveId,
            restartedAt: new Date(now),
          });
        } else {
          timerRepository.startSession({
            timerId: next.timerId,
            archiveId: next.archiveId,
            durationSeconds: next.durationSeconds,
            startedAt: new Date(now),
          });
        }
      } catch {
        showErrorToast("タイマーの開始に失敗しました");
        return;
      }
      set({ timer: next });
      messages().request({
        timerId: next.timerId,
        type: isResuming ? "restart" : "start",
        durationSeconds: next.durationSeconds,
        elapsedSeconds: calculateElapsedSeconds(
          next.durationSeconds,
          next.remainingSeconds
        ),
      });
    },
    pause: ({ isMessageFailureFeedbackEnabled = true } = {}) => {
      const previous = get().timer;
      const now = Date.now();
      const next = timerReducer(previous, { type: "paused", now });
      // reducer が遷移を拒否したかの判定。status の比較は型の絞り込みのため
      if (next === previous || previous.status !== "running") {
        return;
      }
      if (next.status === "finished") {
        finish(previous, next);
        return;
      }
      if (next.status !== "paused") {
        return;
      }
      const elapsedSeconds = calculateElapsedSeconds(
        next.durationSeconds,
        next.remainingSeconds
      );
      try {
        timerRepository.pauseSession({
          timerId: next.timerId,
          archiveId: previous.archiveId,
          elapsedSeconds,
          pausedAt: new Date(now),
        });
      } catch {
        showErrorToast("タイマーの一時停止に失敗しました");
        return;
      }
      set({ timer: next });
      syncArchives();
      messages().request({
        timerId: next.timerId,
        type: "stop",
        durationSeconds: next.durationSeconds,
        elapsedSeconds,
        isMessageFailureFeedbackEnabled,
      });
    },
    tick: (now) => {
      const previous = get().timer;
      const next = timerReducer(previous, { type: "ticked", now });
      if (next === previous) {
        return;
      }
      if (next.status === "finished" && previous.status === "running") {
        finish(previous, next);
        return;
      }
      set({ timer: next });
    },
    reset: () => {
      const previous = get().timer;
      const durationSeconds = preferences().durationSeconds;
      const next = timerReducer(previous, {
        type: "reset",
        durationSeconds,
        latestTimerId:
          previous.status === "idle" ? (readLatestTimer()?.id ?? null) : null,
      });
      if (next === previous) {
        return;
      }
      try {
        if (next.status === "paused") {
          timerRepository.resetTimer({
            timerId: next.timerId,
            durationSeconds,
          });
        }
      } catch {
        showErrorToast("タイマーのリセットに失敗しました");
        return;
      }
      set({ timer: next });
      messages().clear();
    },
    discard: () => {
      const previous = get().timer;
      const next = timerReducer(previous, {
        type: "discarded",
        durationSeconds: preferences().durationSeconds,
      });
      if (next === previous) {
        return;
      }
      set({ timer: next });
      messages().clear();
    },
    changeDuration: (durationSeconds) => {
      const duration = clampTimerDurationSeconds(durationSeconds);
      if (duration === 0) {
        return;
      }
      preferences().setDurationSeconds(duration);
      const previous = get().timer;
      const next = timerReducer(previous, {
        type: "durationChanged",
        durationSeconds: duration,
      });
      if (next === previous) {
        return;
      }
      set({ timer: next });
      messages().clear();
    },
  };
});
