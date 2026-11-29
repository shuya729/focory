import { create } from "zustand";
import { persist } from "zustand/middleware";
import { kvStorage } from "@/lib/kv/storage";

interface TimerPreferencesStore {
  durationSeconds: number;
  setDurationSeconds: (durationSeconds: number) => void;
}

export const useTimerPreferencesStore = create<TimerPreferencesStore>()(
  persist(
    (set) => ({
      durationSeconds: 0,
      setDurationSeconds: (durationSeconds) => set({ durationSeconds }),
    }),
    { name: "focory:timer-preferences", storage: kvStorage }
  )
);
