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

/**
 * ブラウザで Apple / Google にサインインする。
 * 先に匿名セッションを用意し、サーバーが匿名ユーザーの記録を新しいユーザーへ引き継げるようにする。
 */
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

// 前のユーザーの記録が次のユーザーに混ざらないよう、端末の記録を消す
function clearLocalData(userId: string) {
  accountRepository.deleteLocalRecords();
  Storage.removeItemSync(getSyncCursorKey(userId));
  Storage.removeItemSync(LOCAL_DATA_OWNER_KEY);
  useTimerStore.getState().discard();
}

/**
 * 端末の記録を今のユーザーのものとして扱う。
 * サインイン済みだった持ち主から別のユーザーに変わっていたら（ほかの端末でアカウントを削除してセッションが消えたなど）、
 * 前の持ち主の記録を消す。
 */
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

/**
 * 送っていない記録がないことを確かめてからログアウトする。
 * 送れない記録が残っていたら、記録を失わないようログアウトしない。
 */
export async function signOut(): Promise<
  "signed-out" | "timer-running" | "unsynced"
> {
  // 実行中のタイマーの記録は一時停止・完了まで確定しないため、消さないようにする
  if (useTimerStore.getState().timer.status === "running") {
    return "timer-running";
  }
  const user = await ensureSession();
  await syncArchives();
  // 認証できない（オフラインなど）ときも、送れたかを確かめられないので同じく断る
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

/**
 * アカウントを削除する。サインインから時間がたっていてサーバーが削除を断ったら、
 * サインインし直しが要ることを返す。
 */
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
export async function reauthenticate() {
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
}
