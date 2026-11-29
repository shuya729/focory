import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useSettingsStore } from "@/features/settings/stores/settings-store";
import { toNullableSettingValue } from "@/features/settings/utils";
import type { RequestTimerMessageInput } from "@/features/timer/types";
import { fetchClient } from "@/lib/api/client";
import { kvStorage } from "@/lib/kv/storage";
import { showErrorToast } from "@/lib/toast";

interface TimerMessageStore {
  isGenerating: boolean;
  message: string;
  clear: () => void;
  request: (input: RequestTimerMessageInput) => Promise<void>;
}

const generateMessage = async (input: RequestTimerMessageInput) => {
  const { behavior, objective, purpose } = useSettingsStore.getState();
  const { data } = await fetchClient.POST("/v1/messages", {
    body: {
      timerId: input.timerId,
      type: input.type,
      durationSec: input.durationSeconds,
      elapsedSec: input.elapsedSeconds,
      behavior,
      objective: toNullableSettingValue(objective),
      purpose: toNullableSettingValue(purpose),
    },
  });
  const message = data?.data.message.content.trim();
  if (!message) {
    throw new Error("Message generation failed");
  }
  return message;
};

let latestRequestId = 0;

export const useTimerMessageStore = create<TimerMessageStore>()(
  persist(
    (set) => ({
      isGenerating: false,
      message: "",
      clear: () => {
        latestRequestId += 1;
        set({ isGenerating: false, message: "" });
      },
      request: async (input) => {
        latestRequestId += 1;
        const requestId = latestRequestId;
        set({ isGenerating: true, message: "" });
        let message = "";
        try {
          message = await generateMessage(input);
        } catch {
          if (requestId === latestRequestId) {
            set({ isGenerating: false });
            if (input.isMessageFailureFeedbackEnabled !== false) {
              showErrorToast("メッセージの生成に失敗しました");
            }
          }
          return;
        }
        if (requestId !== latestRequestId) {
          return;
        }
        set({ isGenerating: false, message });
      },
    }),
    {
      name: "focory:timer-message",
      storage: kvStorage,
      partialize: ({ message }) => ({ message }),
    }
  )
);
