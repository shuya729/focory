import { create } from "zustand";
import type { BehaviorValue } from "@/features/settings/types";
import { normalizeBehaviorValue } from "@/features/settings/utils";
import { normalizePositiveTimerDurationSeconds } from "@/features/timer/utils";
import { getKVItem, setKVItem } from "@/lib/kv/client";
import {
  type KVKey,
  SETTINGS_BEHAVIOR_KEY,
  SETTINGS_OBJECTIVE_KEY,
  SETTINGS_PURPOSE_KEY,
  TIMER_DURATION_SECONDS_KEY,
} from "@/lib/kv/keys";
import { showErrorToast } from "@/lib/toast";

export interface Settings {
  behavior: BehaviorValue;
  objective: string;
  purpose: string;
  timerDurationSeconds: number;
}

interface SettingsStore extends Settings {
  save: <K extends keyof Settings>(field: K, value: Settings[K]) => boolean;
}

const SETTING_KEYS = {
  behavior: SETTINGS_BEHAVIOR_KEY,
  objective: SETTINGS_OBJECTIVE_KEY,
  purpose: SETTINGS_PURPOSE_KEY,
  timerDurationSeconds: TIMER_DURATION_SECONDS_KEY,
} as const satisfies Record<keyof Settings, KVKey>;

const readSettings = (): Settings => {
  try {
    return {
      behavior: normalizeBehaviorValue(getKVItem(SETTINGS_BEHAVIOR_KEY)),
      objective: getKVItem(SETTINGS_OBJECTIVE_KEY) ?? "",
      purpose: getKVItem(SETTINGS_PURPOSE_KEY) ?? "",
      timerDurationSeconds: normalizePositiveTimerDurationSeconds(
        Number(getKVItem(TIMER_DURATION_SECONDS_KEY)),
        0
      ),
    };
  } catch {
    showErrorToast("設定の読み込みに失敗しました");
    return {
      behavior: normalizeBehaviorValue(null),
      objective: "",
      purpose: "",
      timerDurationSeconds: 0,
    };
  }
};

export const useSettingsStore = create<SettingsStore>()((set) => ({
  ...readSettings(),
  save: (field, value) => {
    try {
      setKVItem(SETTING_KEYS[field], String(value));
    } catch {
      showErrorToast("設定の保存に失敗しました");
      return false;
    }
    set({ [field]: value });
    return true;
  },
}));
