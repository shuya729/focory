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
  | { type: "finishFailed" }
  | { type: "reset"; durationSeconds: number; latestTimerId: string | null }
  | { type: "durationChanged"; durationSeconds: number }
  | { type: "discarded"; durationSeconds: number };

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
