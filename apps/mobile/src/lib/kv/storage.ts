import Storage from "expo-sqlite/kv-store";
import { createJSONStorage } from "zustand/middleware";
import { showErrorToast } from "@/lib/toast";

// ストア作成と同時に保存値を読み込めるよう、同期 API を渡す
export const kvStorage = createJSONStorage(() => ({
  getItem: (name) => {
    try {
      return Storage.getItemSync(name);
    } catch {
      showErrorToast("保存データの読み込みに失敗しました");
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      Storage.setItemSync(name, value);
    } catch {
      showErrorToast("データの保存に失敗しました");
    }
  },
  removeItem: (name) => {
    Storage.removeItemSync(name);
  },
}));
