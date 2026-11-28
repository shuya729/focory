import { MILLISECONDS_PER_SECOND } from "@/constants/timer-constants";
import type {
  TimerRepository,
  TimerState,
  TimerTransition,
} from "@/types/timer";
import {
  calculateElapsedSeconds,
  calculateRemainingSeconds,
  createIdleTimerState,
} from "@/utils/timer-utils";

export class TimerService {
  private readonly repository: TimerRepository;

  constructor(repository: TimerRepository) {
    this.repository = repository;
  }

  startOrResume(state: TimerState): TimerTransition | null {
    if (
      state.isTransitioning ||
      state.isRunning ||
      state.durationSeconds === 0
    ) {
      return null;
    }
    if (
      state.currentTimerId &&
      !state.currentArchiveId &&
      state.remainingSeconds > 0
    ) {
      const restartedAt = new Date();
      const { archiveId } = this.repository.restartSession(
        state.currentTimerId,
        restartedAt
      );
      return {
        state: {
          ...state,
          currentArchiveId: archiveId,
          endsAt:
            restartedAt.getTime() +
            state.remainingSeconds * MILLISECONDS_PER_SECOND,
          isRunning: true,
          isTransitioning: false,
        },
        message: {
          timerId: state.currentTimerId,
          type: "restart",
          durationSeconds: state.durationSeconds,
          elapsedSeconds: calculateElapsedSeconds(
            state.durationSeconds,
            state.remainingSeconds
          ),
        },
      };
    }
    const startedAt = new Date();
    const session = this.repository.startSession(
      state.durationSeconds,
      startedAt
    );
    return {
      state: {
        ...state,
        currentTimerId: session.timerId,
        currentArchiveId: session.archiveId,
        endsAt:
          startedAt.getTime() + state.durationSeconds * MILLISECONDS_PER_SECOND,
        isRunning: true,
        isTransitioning: false,
        remainingSeconds: state.durationSeconds,
      },
      message: {
        timerId: session.timerId,
        type: "start",
        durationSeconds: state.durationSeconds,
        elapsedSeconds: 0,
      },
    };
  }

  pause(state: TimerState): TimerTransition | null {
    if (
      state.isTransitioning ||
      !state.isRunning ||
      !state.currentTimerId ||
      !state.currentArchiveId ||
      state.endsAt === null
    ) {
      return null;
    }
    const pausedAt = new Date();
    const remainingSeconds = calculateRemainingSeconds(
      state.endsAt,
      pausedAt.getTime()
    );
    const elapsedSeconds = calculateElapsedSeconds(
      state.durationSeconds,
      remainingSeconds
    );
    this.repository.pauseSession({
      timerId: state.currentTimerId,
      archiveId: state.currentArchiveId,
      elapsedSeconds,
      pausedAt,
    });
    return {
      state: {
        ...state,
        currentArchiveId: null,
        endsAt: null,
        isRunning: false,
        remainingSeconds,
        isTransitioning: false,
      },
      message: {
        timerId: state.currentTimerId,
        type: "stop",
        durationSeconds: state.durationSeconds,
        elapsedSeconds,
      },
    };
  }

  finish(state: TimerState): TimerTransition | null {
    if (
      state.isTransitioning ||
      !state.isRunning ||
      state.remainingSeconds !== 0 ||
      !state.currentTimerId ||
      !state.currentArchiveId ||
      state.endsAt === null
    ) {
      return null;
    }
    // 完了処理の実行が遅れても記録が増えないよう、終了時刻は予定終了時刻にする
    this.repository.finishSession({
      timerId: state.currentTimerId,
      archiveId: state.currentArchiveId,
      durationSeconds: state.durationSeconds,
      finishedAt: new Date(state.endsAt),
    });
    return {
      state: {
        ...state,
        currentArchiveId: null,
        endsAt: null,
        isRunning: false,
        isTransitioning: false,
      },
      message: {
        timerId: state.currentTimerId,
        type: "finish",
        durationSeconds: state.durationSeconds,
        elapsedSeconds: state.durationSeconds,
      },
    };
  }
  reset(state: TimerState, durationSeconds: number): TimerState | null {
    if (state.isRunning || state.isTransitioning) {
      return null;
    }
    const timerId =
      state.currentTimerId ?? this.repository.findLatestTimer()?.id ?? null;
    if (timerId) {
      this.repository.resetTimer({ timerId, durationSeconds });
    }
    return {
      ...createIdleTimerState(durationSeconds),
      currentTimerId: timerId,
    };
  }
}
