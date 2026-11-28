import type { paths } from "@/lib/api/paths";

/** 選択肢は API（POST /v1/messages）の契約に合わせる */
export type BehaviorValue =
  paths["/v1/messages"]["post"]["requestBody"]["content"]["application/json"]["behavior"];

export interface UserSettings {
  behavior: BehaviorValue;
  objective: string;
  purpose: string;
}

export interface StoredSettings {
  behavior: string | null;
  objective: string | null;
  purpose: string | null;
}

export interface SettingsRepository {
  read(): Promise<StoredSettings>;
  saveObjective(value: string): Promise<void>;
  savePurpose(value: string): Promise<void>;
  saveBehavior(value: BehaviorValue): Promise<void>;
}

export interface TimerPreferenceRepository {
  readDuration(): Promise<string | null>;
  saveDuration(durationSeconds: number): Promise<void>;
}
