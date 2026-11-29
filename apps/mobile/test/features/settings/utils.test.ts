import { expect, it } from "vitest";
import { toNullableSettingValue } from "@/features/settings/utils";

it("API用設定値の前後の空白を除き、空白だけならnullにする", () => {
  expect(toNullableSettingValue("  開発 \n")).toBe("開発");
  expect(toNullableSettingValue(" \n ")).toBeNull();
});
