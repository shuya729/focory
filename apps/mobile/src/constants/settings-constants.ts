import type { BehaviorValue } from "@/types/settings";

export interface BehaviorOption {
  label: string;
  value: BehaviorValue;
}

// API に選択肢が追加されたらラベルの不足が型エラーになるよう、全ての値をキーに持たせる
const BEHAVIOR_LABELS = {
  supporter: "サポーター",
  rival: "ライバル",
  cool: "クール",
  coach: "コーチ",
  swordsman: "剣士",
  trickster: "いたずらっ子",
} as const satisfies Record<BehaviorValue, string>;

export const BEHAVIOR_OPTIONS: readonly BehaviorOption[] = Object.entries(
  BEHAVIOR_LABELS
).map(([value, label]) => ({
  // キーは satisfies で BehaviorValue に限定済み
  value: value as BehaviorValue,
  label,
}));

export const DEFAULT_BEHAVIOR_VALUE: BehaviorValue = "supporter";

export interface SettingLink {
  label: string;
  url: string;
}

export const TERMS_OF_SERVICE_SETTING_LINK: SettingLink = {
  label: "利用規約",
  url: "https://focory.com/term",
} as const;
export const PRIVACY_POLICY_SETTING_LINK: SettingLink = {
  label: "プライバシーポリシー",
  url: "https://focory.com/privacy",
} as const;
export const CONTACT_SETTING_LINK: SettingLink = {
  label: "お問い合わせ",
  url: "https://focory.com/contact",
} as const;

export const SETTINGS_LINK = {
  TERMS_OF_SERVICE: TERMS_OF_SERVICE_SETTING_LINK,
  PRIVACY_POLICY: PRIVACY_POLICY_SETTING_LINK,
  CONTACT: CONTACT_SETTING_LINK,
} as const;
export const SETTINGS_LINKS: SettingLink[] = [
  TERMS_OF_SERVICE_SETTING_LINK,
  PRIVACY_POLICY_SETTING_LINK,
  CONTACT_SETTING_LINK,
] as const;
