process.env.EXPO_PUBLIC_API_URL = "https://api.example.test";

import { vi } from "vitest";

vi.mock("expo-sqlite/kv-store", () => {
  const items = new Map<string, string>();
  return {
    default: {
      getItemSync: (key: string) => items.get(key) ?? null,
      setItemSync: (key: string, value: string) => {
        items.set(key, value);
      },
      removeItemSync: (key: string) => items.delete(key),
    },
  };
});
