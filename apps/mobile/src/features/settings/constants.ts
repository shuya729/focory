import type {
  BehaviorOption,
  BehaviorValue,
  SettingLink,
} from "@/features/settings/types";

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
  value: value as BehaviorValue,
  label,
}));

export const DEFAULT_BEHAVIOR_VALUE: BehaviorValue = "supporter";

export const TERMS_OF_SERVICE_SETTING_LINK: SettingLink = {
  label: "利用規約",
  url: "https://focory.com/term",
};
export const PRIVACY_POLICY_SETTING_LINK: SettingLink = {
  label: "プライバシーポリシー",
  url: "https://focory.com/privacy",
};
export const CONTACT_SETTING_LINK: SettingLink = {
  label: "お問い合わせ",
  url: "https://focory.com/contact",
};

export const SETTINGS_LINKS: SettingLink[] = [
  TERMS_OF_SERVICE_SETTING_LINK,
  PRIVACY_POLICY_SETTING_LINK,
  CONTACT_SETTING_LINK,
];
