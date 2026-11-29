import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useEffect } from "react";
import { AppState } from "react-native";
import {
  TIMER_KEEP_AWAKE_TAG,
  TIMER_TICK_INTERVAL_MS,
} from "@/features/timer/constants";
import { useTimerStore } from "@/features/timer/stores/timer-store";
import { showErrorToast } from "@/lib/toast";

export function useTimerRuntime() {
  const isRunning = useTimerStore((state) => state.timer.status === "running");
  const restore = useTimerStore((state) => state.restore);
  const tick = useTimerStore((state) => state.tick);
  const pause = useTimerStore((state) => state.pause);

  useEffect(() => {
    restore();
  }, [restore]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "background") {
        pause({ isMessageFailureFeedbackEnabled: false });
      }
    });
    return () => subscription.remove();
  }, [pause]);

  useEffect(() => {
    if (!isRunning) {
      return;
    }
    const interval = setInterval(
      () => tick(Date.now()),
      TIMER_TICK_INTERVAL_MS
    );
    activateKeepAwakeAsync(TIMER_KEEP_AWAKE_TAG).catch(() =>
      showErrorToast("画面スリープの抑止に失敗しました")
    );
    return () => {
      clearInterval(interval);
      deactivateKeepAwake(TIMER_KEEP_AWAKE_TAG).catch(() =>
        showErrorToast("画面スリープの解除に失敗しました")
      );
    };
  }, [isRunning, tick]);
}
