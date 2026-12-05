import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useSettingsStore } from "@/features/settings/stores/settings-store";
import { toNullableSettingValue } from "@/features/settings/utils";
import type { RequestTimerMessageInput } from "@/features/timer/types";
import { fetchClient } from "@/lib/api/client";
import { ensureSession } from "@/lib/auth/ensure-session";
import { kvStorage } from "@/lib/kv/storage";
import { showErrorToast } from "@/lib/toast";

interface TimerMessageStore {
  isGenerating: boolean;
  message: string;
  clear: () => void;
  request: (input: RequestTimerMessageInput) => Promise<void>;
}

const generateMessage = async (
  input: RequestTimerMessageInput,
  signal: AbortSignal
) => {
  if (!(await ensureSession())) {
    throw new Error("Not authenticated");
  }
  if (signal.aborted) {
    throw new Error("Message request aborted");
  }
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
    signal,
  });
  const message = data?.data.message.content.trim();
  if (!message) {
    throw new Error("Message generation failed");
  }
  return message;
};

let activeRequest: AbortController | null = null;

const abortActiveRequest = () => {
  activeRequest?.abort();
  activeRequest = null;
};

export const useTimerMessageStore = create<TimerMessageStore>()(
  persist(
    (set) => ({
      isGenerating: false,
      message: "",
      clear: () => {
        abortActiveRequest();
        set({ isGenerating: false, message: "" });
      },
      request: async (input) => {
        abortActiveRequest();
        const request = new AbortController();
        activeRequest = request;
        set({ isGenerating: true, message: "" });
        try {
          const message = await generateMessage(input, request.signal);
          if (!request.signal.aborted) {
            set({ isGenerating: false, message });
          }
        } catch {
          if (request.signal.aborted) {
            return;
          }
          set({ isGenerating: false });
          if (input.isMessageFailureFeedbackEnabled !== false) {
            showErrorToast("メッセージの生成に失敗しました");
          }
        } finally {
          if (activeRequest === request) {
            activeRequest = null;
          }
        }
      },
    }),
    {
      name: "focory:timer-message",
      storage: kvStorage,
      partialize: ({ message }) => ({ message }),
    }
  )
);
