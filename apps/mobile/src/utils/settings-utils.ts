import {
  BEHAVIOR_OPTIONS,
  DEFAULT_BEHAVIOR_VALUE,
} from "@/constants/settings-constants";
import type { BehaviorValue } from "@/types/settings";

export const isBehaviorValue = (value: string): value is BehaviorValue =>
  BEHAVIOR_OPTIONS.some((behaviorOption) => behaviorOption.value === value);

export const normalizeBehaviorValue = (value: string | null): BehaviorValue => {
  if (value && isBehaviorValue(value)) {
    return value;
  }

  return DEFAULT_BEHAVIOR_VALUE;
};

export const toNullableSettingValue = (value: string) => {
  const trimmedValue = value.trim();

  return trimmedValue.length > 0 ? trimmedValue : null;
};
