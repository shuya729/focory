import { useState } from "react";
import { useSettingsStore } from "@/features/settings/stores/settings-store";
import { useTimerStore } from "@/features/timer/stores/timer-store";
import {
  splitTimerDurationSeconds,
  toTimerDurationSeconds,
} from "@/features/timer/utils";

export function useTimerDurationEditor() {
  const durationSeconds = useSettingsStore(
    (state) => state.timerDurationSeconds
  );
  const changeDuration = useTimerStore((state) => state.changeDuration);
  const savedDuration = splitTimerDurationSeconds(durationSeconds);
  const [draftMinutes, setDraftMinutes] = useState<number | null>(null);
  const [draftSeconds, setDraftSeconds] = useState<number | null>(null);
  const selectedMinutes = draftMinutes ?? savedDuration.minutes;
  const selectedSeconds = draftSeconds ?? savedDuration.seconds;
  const selectedDurationSeconds = toTimerDurationSeconds(
    selectedMinutes,
    selectedSeconds
  );

  const saveSelectedDuration = (onSuccess: () => void) => {
    if (selectedDurationSeconds === 0) {
      return;
    }
    if (changeDuration(selectedDurationSeconds)) {
      onSuccess();
    }
  };

  return {
    isSaveDisabled: selectedDurationSeconds === 0,
    saveSelectedDuration,
    selectedMinutes,
    selectedSeconds,
    setSelectedMinutes: setDraftMinutes,
    setSelectedSeconds: setDraftSeconds,
  };
}
