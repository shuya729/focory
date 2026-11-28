// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useSettings } from "@/hooks/use-settings";
import type { UserSettings } from "@/types/settings";
import { createQueryWrapper } from "../query-wrapper";

const mocks = vi.hoisted(() => ({
  data: undefined as UserSettings | undefined,
  save: vi.fn(),
  open: vi.fn(),
  toast: vi.fn(),
}));
vi.mock("@/hooks/data/use-settings-data", () => ({
  useSettingsData: () => ({
    query: { data: mocks.data },
    save: { mutate: mocks.save },
  }),
}));
vi.mock("expo-web-browser", () => ({ openBrowserAsync: mocks.open }));
vi.mock("@/utils/toast-utils", () => ({ showErrorToast: mocks.toast }));
let context: ReturnType<typeof createQueryWrapper>;
beforeEach(() => {
  vi.resetAllMocks();
  mocks.data = undefined;
  context = createQueryWrapper();
});
afterEach(() => {
  cleanup();
  context.client.clear();
});
it("初期値を表示し、取得後に保存設定を表示する", () => {
  const { result, rerender } = renderHook(() => useSettings(), {
    wrapper: context.wrapper,
  });
  expect(result.current.objective).toBe("");
  expect(result.current.selectedBehavior).toBe("supporter");
  mocks.data = { behavior: "rival", objective: "目的", purpose: "理由" };
  rerender();
  expect(result.current.objective).toBe("目的");
  expect(result.current.purpose).toBe("理由");
  expect(result.current.selectedBehavior).toBe("rival");
});
it("入力中は保存せず、編集終了時に入力中の値を保存する", () => {
  const { result } = renderHook(() => useSettings(), {
    wrapper: context.wrapper,
  });
  act(() => {
    result.current.handleChangeObjective("新目的");
    result.current.handleChangePurpose("新理由");
  });
  expect(mocks.save).not.toHaveBeenCalled();
  expect(result.current.objective).toBe("新目的");
  act(() => {
    result.current.handleEndEditingObjective();
    result.current.handleEndEditingPurpose();
  });
  expect(mocks.save.mock.calls.map(([change]) => change)).toEqual([
    { field: "objective", value: "新目的" },
    { field: "purpose", value: "新理由" },
  ]);
});
it("編集していないフィールドは編集終了時に保存しない", () => {
  const { result } = renderHook(() => useSettings(), {
    wrapper: context.wrapper,
  });
  act(() => result.current.handleEndEditingObjective());
  expect(mocks.save).not.toHaveBeenCalled();
});
it("振る舞いは選択した時点で保存する", () => {
  const { result } = renderHook(() => useSettings(), {
    wrapper: context.wrapper,
  });
  act(() => result.current.handleChangeBehavior("coach"));
  expect(mocks.save.mock.calls.map(([change]) => change)).toEqual([
    { field: "behavior", value: "coach" },
  ]);
  expect(result.current.selectedBehavior).toBe("coach");
});
it("保存に成功したら入力中の値を消し、保存済みの値を表示する", () => {
  const { result, rerender } = renderHook(() => useSettings(), {
    wrapper: context.wrapper,
  });
  act(() => result.current.handleChangeObjective("新目的"));
  act(() => result.current.handleEndEditingObjective());
  mocks.data = { behavior: "supporter", objective: "新目的", purpose: "" };
  act(() => mocks.save.mock.calls[0]?.[1]?.onSuccess?.());
  rerender();
  expect(result.current.objective).toBe("新目的");
  act(() => result.current.handleEndEditingObjective());
  expect(mocks.save).toHaveBeenCalledTimes(1);
});
it("保存に失敗したら入力中の値を残す", () => {
  const { result, rerender } = renderHook(() => useSettings(), {
    wrapper: context.wrapper,
  });
  act(() => result.current.handleChangeObjective("未保存"));
  act(() => result.current.handleEndEditingObjective());
  act(() => mocks.save.mock.calls[0]?.[1]?.onError?.());
  mocks.data = { behavior: "rival", objective: "旧目的", purpose: "" };
  rerender();
  expect(result.current.objective).toBe("未保存");
});
it("リンクを開く失敗を通知し、再試行しない", async () => {
  mocks.open.mockRejectedValue(new Error("Open failed"));
  const { result } = renderHook(() => useSettings(), {
    wrapper: context.wrapper,
  });
  act(() => result.current.onClickLink("https://example.test"));
  await waitFor(() =>
    expect(mocks.toast).toHaveBeenCalledWith("リンクを開けませんでした")
  );
  expect(mocks.open).toHaveBeenCalledTimes(1);
});
