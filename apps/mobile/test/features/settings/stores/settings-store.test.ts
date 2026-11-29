import { beforeEach, expect, it, vi } from "vitest";

const SETTINGS_KEY = "focory:settings";
const mocks = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock("@/lib/toast", () => ({ showErrorToast: mocks.toast }));

const importStorage = async () =>
  (await import("expo-sqlite/kv-store")).default;
const importStore = async () =>
  (await import("@/features/settings/stores/settings-store")).useSettingsStore;

beforeEach(() => {
  vi.resetModules();
});

it("保存済みの設定をストア作成時に読み込む", async () => {
  const storage = await importStorage();
  storage.setItemSync(
    SETTINGS_KEY,
    JSON.stringify({
      state: { behavior: "rival", objective: "目的", purpose: "理由" },
      version: 0,
    })
  );
  const store = await importStore();
  expect(store.getState()).toMatchObject({
    behavior: "rival",
    objective: "目的",
    purpose: "理由",
  });
});
it("保存値がなければ既定値で始める", async () => {
  const store = await importStore();
  expect(store.getState()).toMatchObject({
    behavior: "supporter",
    objective: "",
    purpose: "",
  });
});
it("保存すると状態を更新し、ストレージにも書き込む", async () => {
  const storage = await importStorage();
  const store = await importStore();
  store.getState().save("objective", "新目的");
  expect(store.getState().objective).toBe("新目的");
  expect(JSON.parse(storage.getItemSync(SETTINGS_KEY) ?? "{}")).toMatchObject({
    state: { objective: "新目的" },
  });
});
it("書き込みに失敗しても状態は更新し、失敗を通知する", async () => {
  const storage = await importStorage();
  vi.spyOn(storage, "setItemSync").mockImplementation(() => {
    throw new Error("Write failed");
  });
  const store = await importStore();
  store.getState().save("purpose", "理由");
  expect(store.getState().purpose).toBe("理由");
  expect(mocks.toast).toHaveBeenCalledWith("データの保存に失敗しました");
});
it("読み込みに失敗したら既定値で始めて通知する", async () => {
  const storage = await importStorage();
  vi.spyOn(storage, "getItemSync").mockImplementation(() => {
    throw new Error("Read failed");
  });
  const store = await importStore();
  expect(store.getState().objective).toBe("");
  expect(mocks.toast).toHaveBeenCalledWith(
    "保存データの読み込みに失敗しました"
  );
});
