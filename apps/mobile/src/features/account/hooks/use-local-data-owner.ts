import { useEffect } from "react";
import { claimLocalData } from "@/features/account/account-actions";
import { authClient } from "@/lib/auth/client";

// ユーザーが決まったとき、変わったときに、端末の記録の持ち主を確かめる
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
