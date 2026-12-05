import { authClient } from "./client";

type AuthUser = typeof authClient.$Infer.Session.user;

let pendingUser: Promise<AuthUser | null> | null = null;

/**
 * サーバーを使う機能の前に呼び、認証済みのユーザーを返す。
 * セッションがないと確かめられたときだけ匿名ユーザーとしてサインインする。
 * 通信に失敗したときは例外を投げずに null を返す。
 * 実行中に呼ばれたら、実行中の結果を共有する。
 */
export function ensureSession(): Promise<AuthUser | null> {
  pendingUser ??= (async () => {
    try {
      const session = await authClient.getSession();
      if (session.error) {
        // 通信の失敗を「セッションがない」と扱うと、サインイン済みのユーザーが匿名ユーザーに置き換わる
        return null;
      }
      if (session.data) {
        return session.data.user;
      }
      const signIn = await authClient.signIn.anonymous();
      return signIn.data?.user ?? null;
    } catch {
      return null;
    } finally {
      pendingUser = null;
    }
  })();
  return pendingUser;
}
