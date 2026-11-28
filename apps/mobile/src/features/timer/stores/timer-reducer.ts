import { MILLISECONDS_PER_SECOND } from "@/features/timer/constants";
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
    if (state.status !== "idle" && state.status !== "paused") {
      return state;
    }
    const remainingSeconds =
      state.status === "paused"
        ? state.remainingSeconds
        : state.durationSeconds;
    return {
      status: "running",
      archiveId,
      durationSeconds: state.durationSeconds,
      endsAt: now + remainingSeconds * MILLISECONDS_PER_SECOND,
      hasFinishFailed: false,
      remainingSeconds,
      timerId,
    };
  },
  ticked: (state, { now }) => {
    if (state.status !== "running") {
      return state;
    }
    const remainingSeconds = calculateRemainingSeconds(state.endsAt, now);
    return remainingSeconds === state.remainingSeconds
      ? state
      : { ...state, remainingSeconds };
  },
  paused: (state, { now }) =>
    state.status === "running"
      ? {
          status: "paused",
          durationSeconds: state.durationSeconds,
          remainingSeconds: calculateRemainingSeconds(state.endsAt, now),
          timerId: state.timerId,
        }
      : state,
  finished: (state) =>
    state.status === "running"
      ? {
          status: "finished",
          durationSeconds: state.durationSeconds,
          timerId: state.timerId,
        }
      : state,
  finishFailed: (state) =>
    state.status === "running" ? { ...state, hasFinishFailed: true } : state,
  reset: (state, { durationSeconds, timerId }) => {
    if (state.status === "restoring" || state.status === "running") {
      return state;
    }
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
