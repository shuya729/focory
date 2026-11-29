import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_BEHAVIOR_VALUE } from "@/features/settings/constants";
import type { BehaviorValue } from "@/features/settings/types";
import { kvStorage } from "@/lib/kv/storage";

export interface Settings {
  behavior: BehaviorValue;
  objective: string;
  purpose: string;
}

interface SettingsStore extends Settings {
  save: <K extends keyof Settings>(field: K, value: Settings[K]) => void;
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      behavior: DEFAULT_BEHAVIOR_VALUE,
      objective: "",
      purpose: "",
      save: (field, value) => set({ [field]: value }),
    }),
    { name: "focory:settings", storage: kvStorage }
  )
);
