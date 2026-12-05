import { useEffect } from "react";
import { claimLocalData } from "@/features/account/account-actions";
import { authClient } from "@/lib/auth/client";

export function useLocalDataOwner() {
  const user = authClient.useSession().data?.user;
  const userId = user?.id;
  const isAnonymous = Boolean(user?.isAnonymous);

  useEffect(() => {
    if (userId) {
      claimLocalData(userId, isAnonymous);
    }
  }, [userId, isAnonymous]);
}
