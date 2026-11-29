export type TimerMessageType = "start" | "stop" | "restart" | "finish";

export type TimerState =
  | { status: "restoring" }
  | { status: "idle"; durationSeconds: number }
  | {
      status: "paused";
      durationSeconds: number;
      remainingSeconds: number;
      timerId: string;
    }
  | {
      status: "running";
      archiveId: string;
      durationSeconds: number;
      /** epoch ms */
      endsAt: number;
      hasFinishFailed: boolean;
      remainingSeconds: number;
      timerId: string;
    }
  | { status: "finished"; durationSeconds: number; timerId: string };

export type TimerAction =
  | {
      type: "restored";
      preferredDurationSeconds: number;
      timer: StoredTimer | null;
    }
  | { type: "started"; archiveId: string; now: number; timerId: string }
  | { type: "ticked"; now: number }
  | { type: "paused"; now: number }
  | { type: "finished" }
  | { type: "finishFailed" }
  | { type: "reset"; durationSeconds: number; timerId: string | null }
  | { type: "durationChanged"; durationSeconds: number };

export interface TimerMessageState {
  hasMessage: boolean;
  isGenerating: boolean;
  message: string;
}

export interface RequestTimerMessageInput {
  durationSeconds: number;
  elapsedSeconds: number;
  isMessageFailureFeedbackEnabled?: boolean;
  timerId: string;
  type: TimerMessageType;
}

export interface StoredTimer {
  id: string;
  durationSeconds: number;
  elapsedSeconds: number;
}

export interface TimerSession {
  timerId: string;
  archiveId: string;
}

export interface PauseTimerSessionInput extends TimerSession {
  elapsedSeconds: number;
  pausedAt: Date;
}

export interface FinishTimerSessionInput extends TimerSession {
  durationSeconds: number;
  finishedAt: Date;
}

export interface ResetTimerInput {
  timerId: string;
  durationSeconds: number;
}

export interface TimerRepository {
  findLatestTimer(): StoredTimer | undefined;
  startSession(durationSeconds: number, startedAt: Date): TimerSession;
  pauseSession(input: PauseTimerSessionInput): void;
  restartSession(timerId: string, restartedAt: Date): { archiveId: string };
  finishSession(input: FinishTimerSessionInput): void;
  resetTimer(input: ResetTimerInput): void;
}
