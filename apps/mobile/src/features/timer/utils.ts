import { MILLISECONDS_PER_SECOND, SECONDS_PER_MINUTE } from "@/constants/time";
import { MAX_TIMER_DURATION_SECONDS } from "@/features/timer/constants";

const normalizeNonNegativeSeconds = (durationSeconds: number) => {
  if (!Number.isFinite(durationSeconds)) {
    return 0;
  }

  return Math.max(0, Math.trunc(durationSeconds));
};

export const clampTimerDurationSeconds = (
  durationSeconds: number,
  maxDurationSeconds: number = MAX_TIMER_DURATION_SECONDS
) => {
  return Math.min(
    maxDurationSeconds,
    normalizeNonNegativeSeconds(durationSeconds)
  );
};

export const normalizePositiveTimerDurationSeconds = (
  durationSeconds: number,
  fallbackDurationSeconds: number
) => {
  const normalizedDurationSeconds = clampTimerDurationSeconds(durationSeconds);

  if (normalizedDurationSeconds === 0) {
    return clampTimerDurationSeconds(fallbackDurationSeconds);
  }

  return normalizedDurationSeconds;
};

export const splitTimerDurationSeconds = (durationSeconds: number) => {
  const normalizedDurationSeconds = clampTimerDurationSeconds(durationSeconds);

  return {
    minutes: Math.floor(normalizedDurationSeconds / SECONDS_PER_MINUTE),
    seconds: normalizedDurationSeconds % SECONDS_PER_MINUTE,
  };
};

export const toTimerDurationSeconds = (minutes: number, seconds: number) =>
  clampTimerDurationSeconds(minutes * SECONDS_PER_MINUTE + seconds);

export const calculateElapsedSeconds = (
  durationSeconds: number,
  remainingSeconds: number
) => Math.max(durationSeconds - remainingSeconds, 0);

export const formatTimerClock = (durationSeconds: number) => {
  const { minutes, seconds } = splitTimerDurationSeconds(durationSeconds);

  return [
    minutes.toString().padStart(2, "0"),
    seconds.toString().padStart(2, "0"),
  ].join(":");
};

export const calculateRemainingSeconds = (endsAt: number, now: number) =>
  Math.max(Math.ceil((endsAt - now) / MILLISECONDS_PER_SECOND), 0);
