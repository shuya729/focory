import { getKVItem, removeKVItem, setKVItem } from "@/lib/kv/client";
import { TIMER_MESSAGE_KEY } from "@/lib/kv/keys";

export const timerMessageRepository = {
  read(): string | null {
    return getKVItem(TIMER_MESSAGE_KEY);
  },
  save(message: string): void {
    setKVItem(TIMER_MESSAGE_KEY, message);
  },
  clear(): void {
    removeKVItem(TIMER_MESSAGE_KEY);
  },
};
