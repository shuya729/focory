import type { paths } from "@/lib/api/paths";

export type BehaviorValue =
  paths["/v1/messages"]["post"]["requestBody"]["content"]["application/json"]["behavior"];

export interface BehaviorOption {
  label: string;
  value: BehaviorValue;
}

export interface SettingLink {
  label: string;
  url: string;
}
