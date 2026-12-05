import { useEffect, useRef } from "react";
import { fetchClient } from "@/lib/api/client";
import { authClient } from "@/lib/auth/client";
import { ensureSession } from "@/lib/auth/ensure-session";
import { getCurrentDevicePushToken } from "@/lib/notifications/client";
import { showErrorToast } from "@/lib/toast";

// サーバーはトークンをセッションに紐付けるので、セッションが変わるたびに登録し直す
export function usePushTokenRegistration() {
  const sessionId = authClient.useSession().data?.session.id;
  const registeredSessionId = useRef<string | null>(null);

  useEffect(() => {
    if (!sessionId || registeredSessionId.current === sessionId) {
      return;
    }
    registeredSessionId.current = sessionId;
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
  }, [sessionId]);
}
