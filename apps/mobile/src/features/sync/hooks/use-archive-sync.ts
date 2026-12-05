import { useEffect } from "react";
import { AppState } from "react-native";
import { syncArchives } from "@/features/sync/sync-archives";
import { authClient } from "@/lib/auth/client";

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
