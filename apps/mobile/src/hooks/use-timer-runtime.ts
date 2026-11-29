import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { TIMER_TICK_INTERVAL_MS } from "@/constants/timer-constants";
import { timerRepository } from "@/repositories/timer-repository";
import { timerReducer } from "@/services/timer-reducer";
import type {
  StoredTimer,
  TimerAction,
  TimerMessageState,
  TimerState,
} from "@/types/timer";
import { calculateElapsedSeconds } from "@/utils/timer-utils";
import { showErrorToast } from "@/utils/toast-utils";
import { useTimerPreferenceData } from "./data/use-timer-preference-data";
import { useTimerLifecycle } from "./use-timer-lifecycle";
import { useTimerMessage } from "./use-timer-message";

export interface TimerSnapshot {
  timerMessageState: TimerMessageState;
  timerState: TimerState;
}
export interface TimerActions {
  pauseTimer: () => void;
  resetTimer: () => void;
  startOrResumeTimer: () => void;
}
export interface TimerPreference {
  durationSeconds: number;
  isSaving: boolean;
  saveTimerDuration: (
    durationSeconds: number,
    options: { onSuccess: () => void }
  ) => void;
}

const readLatestTimer = (): StoredTimer | null => {
  try {
    return timerRepository.findLatestTimer() ?? null;
  } catch {
    showErrorToast("タイマー状態の読み込みに失敗しました");
    return null;
  }
};

export function useTimerRuntime() {
  const { query: durationQuery, save: saveDuration } = useTimerPreferenceData();
  const { clearTimerMessage, queueTimerMessageUpdate, timerMessageState } =
    useTimerMessage();
  const [timerState, dispatchToReducer] = useReducer(timerReducer, {
    status: "restoring",
  });
  const timerStateRef = useRef(timerState);
  const preferredDurationSeconds = durationQuery.data ?? 0;

  const dispatch = useCallback((action: TimerAction) => {
    timerStateRef.current = timerReducer(timerStateRef.current, action);
    dispatchToReducer(action);
  }, []);

  useEffect(() => {
    if (timerState.status !== "restoring" || durationQuery.isPending) {
      return;
    }
    const timer = readLatestTimer();
    dispatch({ type: "restored", timer, preferredDurationSeconds });
    const restored = timerStateRef.current;
    if (
      restored.status === "paused" &&
      restored.durationSeconds !== preferredDurationSeconds
    ) {
      saveDuration.mutate(restored.durationSeconds);
    }
  }, [
    dispatch,
    durationQuery.isPending,
    preferredDurationSeconds,
    saveDuration.mutate,
    timerState.status,
  ]);

  useEffect(() => {
    if (timerState.status !== "running") {
      return;
    }
    const interval = setInterval(
      () => dispatch({ type: "ticked", now: Date.now() }),
      TIMER_TICK_INTERVAL_MS
    );
    return () => clearInterval(interval);
  }, [dispatch, timerState.status]);

  const startOrResumeTimer = useCallback(() => {
    const state = timerStateRef.current;
    if (
      (state.status !== "idle" && state.status !== "paused") ||
      state.durationSeconds === 0
    ) {
      return;
    }
    const now = Date.now();
    try {
      const session =
        state.status === "paused"
          ? {
              timerId: state.timerId,
              ...timerRepository.restartSession(state.timerId, new Date(now)),
            }
          : timerRepository.startSession(state.durationSeconds, new Date(now));
      dispatch({ type: "started", now, ...session });
    } catch {
      showErrorToast("タイマーの開始に失敗しました");
      return;
    }
    const started = timerStateRef.current;
    if (started.status !== "running") {
      return;
    }
    queueTimerMessageUpdate({
      timerId: started.timerId,
      type: state.status === "paused" ? "restart" : "start",
      durationSeconds: started.durationSeconds,
      elapsedSeconds: calculateElapsedSeconds(
        started.durationSeconds,
        started.remainingSeconds
      ),
    });
  }, [dispatch, queueTimerMessageUpdate]);

  const pauseTimer = useCallback(
    (isMessageFailureFeedbackEnabled = true) => {
      const state = timerStateRef.current;
      if (state.status !== "running") {
        return;
      }
      const now = Date.now();
      const paused = timerReducer(state, { type: "paused", now });
      if (paused.status !== "paused") {
        return;
      }
      const elapsedSeconds = calculateElapsedSeconds(
        paused.durationSeconds,
        paused.remainingSeconds
      );
      try {
        timerRepository.pauseSession({
          timerId: state.timerId,
          archiveId: state.archiveId,
          elapsedSeconds,
          pausedAt: new Date(now),
        });
      } catch {
        showErrorToast("タイマーの一時停止に失敗しました");
        return;
      }
      dispatch({ type: "paused", now });
      queueTimerMessageUpdate({
        timerId: state.timerId,
        type: "stop",
        durationSeconds: state.durationSeconds,
        elapsedSeconds,
        isMessageFailureFeedbackEnabled,
      });
    },
    [dispatch, queueTimerMessageUpdate]
  );

  useEffect(() => {
    const state = timerState;
    if (
      state.status !== "running" ||
      state.remainingSeconds !== 0 ||
      state.hasFinishFailed
    ) {
      return;
    }
    try {
      // 完了処理が遅れても記録が増えないよう、予定終了時刻で記録する
      timerRepository.finishSession({
        timerId: state.timerId,
        archiveId: state.archiveId,
        durationSeconds: state.durationSeconds,
        finishedAt: new Date(state.endsAt),
      });
    } catch {
      showErrorToast("タイマーの完了処理に失敗しました");
      dispatch({ type: "finishFailed" });
      return;
    }
    dispatch({ type: "finished" });
    queueTimerMessageUpdate({
      timerId: state.timerId,
      type: "finish",
      durationSeconds: state.durationSeconds,
      elapsedSeconds: state.durationSeconds,
    });
  }, [dispatch, queueTimerMessageUpdate, timerState]);

  useTimerLifecycle(timerState.status === "running", pauseTimer);

  const resetTimer = useCallback(() => {
    const state = timerStateRef.current;
    if (state.status === "restoring" || state.status === "running") {
      return;
    }
    const timerId =
      state.status === "idle" ? (readLatestTimer()?.id ?? null) : state.timerId;
    try {
      if (timerId) {
        timerRepository.resetTimer({
          timerId,
          durationSeconds: preferredDurationSeconds,
        });
      }
    } catch {
      showErrorToast("タイマーのリセットに失敗しました");
      return;
    }
    dispatch({
      type: "reset",
      durationSeconds: preferredDurationSeconds,
      timerId,
    });
    clearTimerMessage();
  }, [clearTimerMessage, dispatch, preferredDurationSeconds]);

  const saveTimerDuration = useCallback(
    (durationSeconds: number, options: { onSuccess: () => void }) => {
      saveDuration.mutate(durationSeconds, {
        onSuccess: (duration) => {
          if (timerStateRef.current.status !== "running") {
            clearTimerMessage();
            dispatch({ type: "durationChanged", durationSeconds: duration });
          }
          options.onSuccess();
        },
      });
    },
    [clearTimerMessage, dispatch, saveDuration.mutate]
  );

  const actions = useMemo(
    () => ({ pauseTimer: () => pauseTimer(), resetTimer, startOrResumeTimer }),
    [pauseTimer, resetTimer, startOrResumeTimer]
  );
  const preference = useMemo(
    () => ({
      durationSeconds: preferredDurationSeconds,
      saveTimerDuration,
      isSaving: saveDuration.isPending,
    }),
    [preferredDurationSeconds, saveTimerDuration, saveDuration.isPending]
  );
  const snapshot = useMemo(
    () => ({ timerMessageState, timerState }),
    [timerMessageState, timerState]
  );
  return { actions, preference, snapshot };
}
