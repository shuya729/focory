import Storage from "expo-sqlite/kv-store";
import type { KVKey } from "./keys";

export function getKVItem(key: KVKey): string | null {
  return Storage.getItemSync(key);
}

export function setKVItem(key: KVKey, value: string): void {
  Storage.setItemSync(key, value);
}

export function removeKVItem(key: KVKey): void {
  Storage.removeItemSync(key);
}
