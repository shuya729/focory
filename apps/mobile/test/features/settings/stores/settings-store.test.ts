import { beforeEach, expect, it, vi } from "vitest";
import {
  SETTINGS_BEHAVIOR_KEY,
  SETTINGS_OBJECTIVE_KEY,
  SETTINGS_PURPOSE_KEY,
  TIMER_DURATION_SECONDS_KEY,
} from "@/lib/kv/keys";

const mocks = vi.hoisted(() => ({
  stored: new Map<string, string>(),
  get: vi.fn(),
  set: vi.fn(),
  toast: vi.fn(),
}));
vi.mock("@/lib/kv/client", () => ({
  getKVItem: mocks.get,
  setKVItem: mocks.set,
}));
vi.mock("@/lib/toast", () => ({ showErrorToast: mocks.toast }));

const importStore = async () =>
  (await import("@/features/settings/stores/settings-store")).useSettingsStore;

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  mocks.stored = new Map();
  mocks.get.mockImplementation((key: string) => mocks.stored.get(key) ?? null);
});

it("保存済みの設定を既存のキーから読み込む", async () => {
  mocks.stored = new Map([
    [SETTINGS_OBJECTIVE_KEY, "目的"],
    [SETTINGS_PURPOSE_KEY, "理由"],
    [SETTINGS_BEHAVIOR_KEY, "rival"],
    [TIMER_DURATION_SECONDS_KEY, "900"],
  ]);
  const store = await importStore();
  expect(store.getState()).toMatchObject({
    objective: "目的",
    purpose: "理由",
    behavior: "rival",
    timerDurationSeconds: 900,
  });
});
it("保存値がない・不正なら既定値にする", async () => {
  mocks.stored = new Map([
    [SETTINGS_BEHAVIOR_KEY, "unknown"],
    [TIMER_DURATION_SECONDS_KEY, "abc"],
  ]);
  const store = await importStore();
  expect(store.getState()).toMatchObject({
    objective: "",
    purpose: "",
    behavior: "supporter",
    timerDurationSeconds: 0,
  });
});
it("読み込みに失敗したら既定値で始めて通知する", async () => {
  mocks.get.mockImplementation(() => {
    throw new Error("Read failed");
  });
  const store = await importStore();
  expect(store.getState().objective).toBe("");
  expect(mocks.toast).toHaveBeenCalledWith("設定の読み込みに失敗しました");
});
it("保存すると対応するキーに書き込み、状態を更新する", async () => {
  const store = await importStore();
  expect(store.getState().save("objective", "新目的")).toBe(true);
  expect(store.getState().save("timerDurationSeconds", 600)).toBe(true);
  expect(mocks.set).toHaveBeenCalledWith(SETTINGS_OBJECTIVE_KEY, "新目的");
  expect(mocks.set).toHaveBeenCalledWith(TIMER_DURATION_SECONDS_KEY, "600");
  expect(store.getState()).toMatchObject({
    objective: "新目的",
    timerDurationSeconds: 600,
  });
});
it("保存に失敗したら状態を変えずに通知する", async () => {
  const store = await importStore();
  mocks.set.mockImplementation(() => {
    throw new Error("Write failed");
  });
  expect(store.getState().save("purpose", "理由")).toBe(false);
  expect(store.getState().purpose).toBe("");
  expect(mocks.toast).toHaveBeenCalledWith("設定の保存に失敗しました");
});
