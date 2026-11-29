import { create } from "zustand";
import { useSettingsStore } from "@/features/settings/stores/settings-store";
import { useTimerMessageStore } from "@/features/timer/stores/timer-message-store";
import { timerReducer } from "@/features/timer/stores/timer-reducer";
import { timerRepository } from "@/features/timer/timer-repository";
import type {
  StoredTimer,
  TimerAction,
  TimerState,
} from "@/features/timer/types";
import {
  calculateElapsedSeconds,
  clampTimerDurationSeconds,
} from "@/features/timer/utils";
import { showErrorToast } from "@/lib/toast";

interface TimerStore {
  timer: TimerState;
  changeDuration: (durationSeconds: number) => boolean;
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
  const dispatch = (action: TimerAction) =>
    set(({ timer }) => ({ timer: timerReducer(timer, action) }));
  const messages = () => useTimerMessageStore.getState();
  const settings = () => useSettingsStore.getState();

  const finish = () => {
    const { timer } = get();
    if (timer.status !== "running") {
      return;
    }
    try {
      // 完了処理が遅れても記録が増えないよう、予定終了時刻で記録する
      timerRepository.finishSession({
        timerId: timer.timerId,
        archiveId: timer.archiveId,
        durationSeconds: timer.durationSeconds,
        finishedAt: new Date(timer.endsAt),
      });
    } catch {
      showErrorToast("タイマーの完了処理に失敗しました");
      dispatch({ type: "finishFailed" });
      return;
    }
    dispatch({ type: "finished" });
    messages().request({
      timerId: timer.timerId,
      type: "finish",
      durationSeconds: timer.durationSeconds,
      elapsedSeconds: timer.durationSeconds,
    });
  };

  return {
    timer: { status: "restoring" },
    restore: () => {
      if (get().timer.status !== "restoring") {
        return;
      }
      const preferredDurationSeconds = settings().timerDurationSeconds;
      dispatch({
        type: "restored",
        timer: readLatestTimer(),
        preferredDurationSeconds,
      });
      const { timer } = get();
      if (
        timer.status === "paused" &&
        timer.durationSeconds !== preferredDurationSeconds
      ) {
        settings().save("timerDurationSeconds", timer.durationSeconds);
      }
    },
    start: () => {
      const previous = get().timer;
      if (
        (previous.status !== "idle" && previous.status !== "paused") ||
        previous.durationSeconds === 0
      ) {
        return;
      }
      const now = Date.now();
      try {
        const session =
          previous.status === "paused"
            ? {
                timerId: previous.timerId,
                ...timerRepository.restartSession(
                  previous.timerId,
                  new Date(now)
                ),
              }
            : timerRepository.startSession(
                previous.durationSeconds,
                new Date(now)
              );
        dispatch({ type: "started", now, ...session });
      } catch {
        showErrorToast("タイマーの開始に失敗しました");
        return;
      }
      const { timer } = get();
      if (timer.status !== "running") {
        return;
      }
      messages().request({
        timerId: timer.timerId,
        type: previous.status === "paused" ? "restart" : "start",
        durationSeconds: timer.durationSeconds,
        elapsedSeconds: calculateElapsedSeconds(
          timer.durationSeconds,
          timer.remainingSeconds
        ),
      });
    },
    pause: ({ isMessageFailureFeedbackEnabled = true } = {}) => {
      const running = get().timer;
      if (running.status !== "running") {
        return;
      }
      const now = Date.now();
      const paused = timerReducer(running, { type: "paused", now });
      if (paused.status !== "paused") {
        return;
      }
      const elapsedSeconds = calculateElapsedSeconds(
        paused.durationSeconds,
        paused.remainingSeconds
      );
      try {
        timerRepository.pauseSession({
          timerId: running.timerId,
          archiveId: running.archiveId,
          elapsedSeconds,
          pausedAt: new Date(now),
        });
      } catch {
        showErrorToast("タイマーの一時停止に失敗しました");
        return;
      }
      set({ timer: paused });
      messages().request({
        timerId: running.timerId,
        type: "stop",
        durationSeconds: running.durationSeconds,
        elapsedSeconds,
        isMessageFailureFeedbackEnabled,
      });
    },
    tick: (now) => {
      dispatch({ type: "ticked", now });
      const { timer } = get();
      if (
        timer.status === "running" &&
        timer.remainingSeconds === 0 &&
        !timer.hasFinishFailed
      ) {
        finish();
      }
    },
    reset: () => {
      const { timer } = get();
      if (timer.status === "restoring" || timer.status === "running") {
        return;
      }
      const durationSeconds = settings().timerDurationSeconds;
      const timerId =
        timer.status === "idle"
          ? (readLatestTimer()?.id ?? null)
          : timer.timerId;
      try {
        if (timerId) {
          timerRepository.resetTimer({ timerId, durationSeconds });
        }
      } catch {
        showErrorToast("タイマーのリセットに失敗しました");
        return;
      }
      dispatch({ type: "reset", durationSeconds, timerId });
      messages().clear();
    },
    changeDuration: (durationSeconds) => {
      const duration = clampTimerDurationSeconds(durationSeconds);
      if (
        duration === 0 ||
        !settings().save("timerDurationSeconds", duration)
      ) {
        return false;
      }
      if (get().timer.status !== "running") {
        messages().clear();
        dispatch({ type: "durationChanged", durationSeconds: duration });
      }
      return true;
    },
  };
});
