import { MILLISECONDS_PER_SECOND } from "@/constants/time";
import type { TimerAction, TimerState } from "@/features/timer/types";
import {
  calculateRemainingSeconds,
  clampTimerDurationSeconds,
  normalizePositiveTimerDurationSeconds,
} from "@/features/timer/utils";

type ActionOf<T extends TimerAction["type"]> = Extract<
  TimerAction,
  { type: T }
>;

const caseReducers: {
  [T in TimerAction["type"]]: (
    state: TimerState,
    action: ActionOf<T>
  ) => TimerState;
} = {
  restored: (state, { timer, preferredDurationSeconds }) => {
    if (state.status !== "restoring") {
      return state;
    }
    const idle: TimerState = {
      status: "idle",
      durationSeconds: preferredDurationSeconds,
    };
    if (!timer) {
      return idle;
    }
    const durationSeconds = normalizePositiveTimerDurationSeconds(
      timer.durationSeconds,
      preferredDurationSeconds
    );
    const remainingSeconds = Math.max(
      durationSeconds - clampTimerDurationSeconds(timer.elapsedSeconds),
      0
    );
    return remainingSeconds === 0
      ? idle
      : {
          status: "paused",
          durationSeconds,
          remainingSeconds,
          timerId: timer.id,
        };
  },
  started: (state, { archiveId, now, timerId }) => {
    if (
      (state.status !== "idle" && state.status !== "paused") ||
      state.durationSeconds === 0
    ) {
      return state;
    }
    const isResuming = state.status === "paused";
    const remainingSeconds = isResuming
      ? state.remainingSeconds
      : state.durationSeconds;
    return {
      status: "running",
      archiveId,
      durationSeconds: state.durationSeconds,
      endsAt: now + remainingSeconds * MILLISECONDS_PER_SECOND,
      hasFinishFailed: false,
      remainingSeconds,
      timerId: isResuming ? state.timerId : timerId,
    };
  },
  ticked: (state, { now }) => {
    if (state.status !== "running") {
      return state;
    }
    const remainingSeconds = calculateRemainingSeconds(state.endsAt, now);
    // 完了の保存に失敗した後は、tick では再試行しない
    if (remainingSeconds === 0 && !state.hasFinishFailed) {
      return {
        status: "finished",
        durationSeconds: state.durationSeconds,
        timerId: state.timerId,
      };
    }
    return remainingSeconds === state.remainingSeconds
      ? state
      : { ...state, remainingSeconds };
  },
  paused: (state, { now }) => {
    if (state.status !== "running") {
      return state;
    }
    const remainingSeconds = calculateRemainingSeconds(state.endsAt, now);
    // 終了予定時刻を過ぎてからの一時停止は、次の tick を待たずに完了として扱う
    if (remainingSeconds === 0) {
      return {
        status: "finished",
        durationSeconds: state.durationSeconds,
        timerId: state.timerId,
      };
    }
    return {
      status: "paused",
      durationSeconds: state.durationSeconds,
      remainingSeconds,
      timerId: state.timerId,
    };
  },
  finishFailed: (state) =>
    state.status === "running" ? { ...state, hasFinishFailed: true } : state,
  reset: (state, { durationSeconds, latestTimerId }) => {
    if (state.status === "restoring" || state.status === "running") {
      return state;
    }
    const timerId = state.status === "idle" ? latestTimerId : state.timerId;
    return timerId
      ? {
          status: "paused",
          durationSeconds,
          remainingSeconds: durationSeconds,
          timerId,
        }
      : { status: "idle", durationSeconds };
  },
  durationChanged: (state, { durationSeconds }) =>
    state.status === "restoring" || state.status === "running"
      ? state
      : { status: "idle", durationSeconds },
  // 端末の記録を消したとき（ログアウト・アカウントの削除）に、消したタイマーを手放す
  discarded: (state, { durationSeconds }) =>
    state.status === "restoring" || state.status === "running"
      ? state
      : { status: "idle", durationSeconds },
};

export function timerReducer(
  state: TimerState,
  action: TimerAction
): TimerState {
  const caseReducer = caseReducers[action.type] as (
    state: TimerState,
    action: TimerAction
  ) => TimerState;
  return caseReducer(state, action);
}
