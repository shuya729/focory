import { useEffect, useRef } from "react";
import { fetchClient } from "@/lib/api/client";
import { ensureSession } from "@/lib/auth/ensure-session";
import { getCurrentDevicePushToken } from "@/lib/notifications/client";
import { showErrorToast } from "@/lib/toast";

export function usePushTokenRegistration() {
  const hasRequested = useRef(false);

  useEffect(() => {
    if (hasRequested.current) {
      return;
    }
    hasRequested.current = true;
    const register = async () => {
      try {
        // 認証できていない（オフラインなど）ときは、失敗として通知せずに登録をやめる
        if (!(await ensureSession())) {
          return;
        }
        const token = await getCurrentDevicePushToken();
        if (!token) {
          return;
        }
        const { error } = await fetchClient.POST("/v1/push-tokens", {
          body: { token },
        });
        if (error) {
          throw new Error("Push token registration failed");
        }
      } catch {
        showErrorToast("通知設定の登録に失敗しました");
      }
    };
    register();
  }, []);
}
