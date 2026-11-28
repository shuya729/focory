// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useSettings } from "@/features/settings/hooks/use-settings";
import { useSettingsStore } from "@/features/settings/stores/settings-store";

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  open: vi.fn(),
  toast: vi.fn(),
}));
vi.mock("@/lib/kv/client", () => ({
  getKVItem: () => null,
  setKVItem: vi.fn(),
}));
vi.mock("expo-web-browser", () => ({ openBrowserAsync: mocks.open }));
vi.mock("@/lib/toast", () => ({ showErrorToast: mocks.toast }));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.save.mockReturnValue(true);
  useSettingsStore.setState({
    behavior: "supporter",
    objective: "目的",
    purpose: "理由",
    timerDurationSeconds: 600,
    save: mocks.save,
  });
});
afterEach(cleanup);

it("保存済みの設定を表示する", () => {
  const { result } = renderHook(() => useSettings());
  expect(result.current.objective).toBe("目的");
  expect(result.current.purpose).toBe("理由");
  expect(result.current.selectedBehavior).toBe("supporter");
});
it("入力中は保存せず、編集終了時に入力中の値を保存する", () => {
  const { result } = renderHook(() => useSettings());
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
  expect(mocks.save.mock.calls).toEqual([
    ["objective", "新目的"],
    ["purpose", "新理由"],
  ]);
});
it("編集していないフィールドは編集終了時に保存しない", () => {
  const { result } = renderHook(() => useSettings());
  act(() => result.current.handleEndEditingObjective());
  expect(mocks.save).not.toHaveBeenCalled();
});
it("振る舞いは選択した時点で保存する", () => {
  const { result } = renderHook(() => useSettings());
  act(() => result.current.handleChangeBehavior("coach"));
  expect(mocks.save).toHaveBeenCalledWith("behavior", "coach");
});
it("保存に成功したら入力中の値を消し、保存済みの値を表示する", () => {
  const { result } = renderHook(() => useSettings());
  act(() => result.current.handleChangeObjective("新目的"));
  act(() => {
    useSettingsStore.setState({ objective: "新目的" });
    result.current.handleEndEditingObjective();
  });
  act(() => result.current.handleEndEditingObjective());
  expect(mocks.save).toHaveBeenCalledTimes(1);
  expect(result.current.objective).toBe("新目的");
});
it("保存に失敗したら入力中の値を残す", () => {
  mocks.save.mockReturnValue(false);
  const { result } = renderHook(() => useSettings());
  act(() => result.current.handleChangeObjective("未保存"));
  act(() => result.current.handleEndEditingObjective());
  expect(result.current.objective).toBe("未保存");
});
it("リンクを開く失敗を通知する", async () => {
  mocks.open.mockRejectedValue(new Error("Open failed"));
  const { result } = renderHook(() => useSettings());
  act(() => {
    result.current.onClickLink("https://example.test");
  });
  await waitFor(() =>
    expect(mocks.toast).toHaveBeenCalledWith("リンクを開けませんでした")
  );
});
