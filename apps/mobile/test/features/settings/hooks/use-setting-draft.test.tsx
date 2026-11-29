// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useSettingDraft } from "@/features/settings/hooks/use-setting-draft";
import { useSettingsStore } from "@/features/settings/stores/settings-store";

const save = vi.hoisted(() => vi.fn());
vi.mock("@/lib/toast", () => ({ showErrorToast: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
  useSettingsStore.setState({ objective: "目的", purpose: "理由", save });
});
afterEach(cleanup);

it("保存済みの値を表示する", () => {
  const { result } = renderHook(() => useSettingDraft("objective"));
  expect(result.current.value).toBe("目的");
});
it("入力中は保存せず、保存時に入力中の値を保存して下書きを消す", () => {
  const { result } = renderHook(() => useSettingDraft("purpose"));
  act(() => result.current.setValue("新理由"));
  expect(save).not.toHaveBeenCalled();
  expect(result.current.value).toBe("新理由");
  act(() => result.current.save());
  expect(save).toHaveBeenCalledWith("purpose", "新理由");
  act(() => useSettingsStore.setState({ purpose: "保存済み" }));
  expect(result.current.value).toBe("保存済み");
});
it("編集していなければ保存しない", () => {
  const { result } = renderHook(() => useSettingDraft("objective"));
  act(() => result.current.save());
  expect(save).not.toHaveBeenCalled();
});
