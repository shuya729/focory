import { beforeEach, expect, it, vi } from "vitest";

vi.mock("@/lib/toast", () => ({ showErrorToast: vi.fn() }));

const PREFERENCES_KEY = "focory:timer-preferences";
const importStorage = async () =>
  (await import("expo-sqlite/kv-store")).default;
const importStore = async () =>
  (await import("@/features/timer/stores/timer-preferences-store"))
    .useTimerPreferencesStore;

beforeEach(() => {
  vi.resetModules();
});

it("保存済みのタイマーの長さをストア作成時に読み込む", async () => {
  (await importStorage()).setItemSync(
    PREFERENCES_KEY,
    JSON.stringify({ state: { durationSeconds: 900 }, version: 0 })
  );
  const store = await importStore();
  expect(store.getState().durationSeconds).toBe(900);
});
it("変更したタイマーの長さを保存する", async () => {
  const store = await importStore();
  store.getState().setDurationSeconds(1200);
  const saved = (await importStorage()).getItemSync(PREFERENCES_KEY);
  expect(JSON.parse(saved ?? "null")).toEqual({
    state: { durationSeconds: 1200 },
    version: 0,
  });
});
