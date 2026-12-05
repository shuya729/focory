import { useEffect } from "react";
import { AppState } from "react-native";
import { syncArchives } from "@/features/sync/sync-archives";
import { authClient } from "@/lib/auth/client";

// 起動・サインインでユーザーが決まったときと、アプリが前面に戻ったときに同期する
export function useArchiveSync() {
  const userId = authClient.useSession().data?.user.id;

  useEffect(() => {
    if (userId) {
      syncArchives();
    }
  }, [userId]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        syncArchives();
      }
    });
    return () => subscription.remove();
  }, []);
}
