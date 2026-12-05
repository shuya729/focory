import Storage from "expo-sqlite/kv-store";
import { accountRepository } from "@/features/account/account-repository";
import { getSyncCursorKey, syncArchives } from "@/features/sync/sync-archives";
import { syncRepository } from "@/features/sync/sync-repository";
import { useTimerStore } from "@/features/timer/stores/timer-store";
import { authClient } from "@/lib/auth/client";
import { ensureSession } from "@/lib/auth/ensure-session";

export type SignInProvider = "apple" | "google";

const SIGN_IN_CALLBACK_URL = "/settings";
const LOCAL_DATA_OWNER_KEY = "focory:local-data-owner";

// 匿名ユーザーの記録をサーバーで引き継ぐため、先に匿名セッションを用意する
export async function signInWithProvider(provider: SignInProvider) {
  if (!(await ensureSession())) {
    throw new Error("Not authenticated");
  }
  const { error } = await authClient.signIn.social({
    provider,
    callbackURL: SIGN_IN_CALLBACK_URL,
  });
  if (error) {
    throw new Error("Sign-in failed");
  }
}

function clearLocalData(userId: string) {
  accountRepository.deleteLocalRecords();
  Storage.removeItemSync(getSyncCursorKey(userId));
  Storage.removeItemSync(LOCAL_DATA_OWNER_KEY);
  useTimerStore.getState().discard();
}

export function claimLocalData(userId: string, isAnonymous: boolean) {
  const ownerId = Storage.getItemSync(LOCAL_DATA_OWNER_KEY);
  if (ownerId && ownerId !== userId) {
    clearLocalData(ownerId);
  }
  // 匿名ユーザーの記録はサインインで引き継ぐため、持ち主にはサインイン済みのユーザーだけを残す
  if (!isAnonymous) {
    Storage.setItemSync(LOCAL_DATA_OWNER_KEY, userId);
  }
}

export async function signOut(): Promise<
  "signed-out" | "timer-running" | "unsynced"
> {
  // 実行中のタイマーの記録は一時停止・完了まで確定しないため、消さないようにする
  if (useTimerStore.getState().timer.status === "running") {
    return "timer-running";
  }
  const user = await ensureSession();
  await syncArchives();
  if (!user || syncRepository.selectUnsyncedArchives(1).length > 0) {
    return "unsynced";
  }
  const { error } = await authClient.signOut();
  if (error) {
    throw new Error("Sign-out failed");
  }
  clearLocalData(user.id);
  await ensureSession();
  return "signed-out";
}

export async function deleteAccount(): Promise<
  "deleted" | "reauthenticate" | "timer-running"
> {
  if (useTimerStore.getState().timer.status === "running") {
    return "timer-running";
  }
  const user = await ensureSession();
  if (!user) {
    throw new Error("Not authenticated");
  }
  const { error } = await authClient.deleteUser();
  if (error?.code === "SESSION_EXPIRED") {
    return "reauthenticate";
  }
  if (error) {
    throw new Error("Account deletion failed");
  }
  clearLocalData(user.id);
  await ensureSession();
  return "deleted";
}

// 別のサービスでサインインすると別のユーザーになりうるため、今のアカウントと同じサービスでサインインし直す
export async function reauthenticate(): Promise<
  "reauthenticated" | "account-mismatch"
> {
  const user = await ensureSession();
  if (!user) {
    throw new Error("Not authenticated");
  }
  const { data, error } = await authClient.listAccounts();
  const provider = data
    ?.map((account) => account.providerId)
    .find(
      (providerId): providerId is SignInProvider =>
        providerId === "apple" || providerId === "google"
    );
  if (error || !provider) {
    throw new Error("Sign-in provider not found");
  }
  await signInWithProvider(provider);
  // アカウントの選択で別のアカウントを選ぶと、続く削除がそのアカウントに対して行われてしまう
  const reauthenticatedUser = await ensureSession();
  return reauthenticatedUser?.id === user.id
    ? "reauthenticated"
    : "account-mismatch";
}
