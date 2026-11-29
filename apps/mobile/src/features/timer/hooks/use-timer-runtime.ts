import { useCallback, useEffect } from "react";
import { TIMER_TICK_INTERVAL_MS } from "@/features/timer/constants";
import { useTimerLifecycle } from "@/features/timer/hooks/use-timer-lifecycle";
import { useTimerStore } from "@/features/timer/stores/timer-store";

export function useTimerRuntime() {
  const isRunning = useTimerStore((state) => state.timer.status === "running");
  const restore = useTimerStore((state) => state.restore);
  const tick = useTimerStore((state) => state.tick);
  const pause = useTimerStore((state) => state.pause);

  useEffect(() => {
    restore();
  }, [restore]);

  useEffect(() => {
    if (!isRunning) {
      return;
    }
    const interval = setInterval(
      () => tick(Date.now()),
      TIMER_TICK_INTERVAL_MS
    );
    return () => clearInterval(interval);
  }, [isRunning, tick]);

  const pauseInBackground = useCallback(
    () => pause({ isMessageFailureFeedbackEnabled: false }),
    [pause]
  );
  useTimerLifecycle(isRunning, pauseInBackground);
}
