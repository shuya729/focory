import { authClient } from "./client";

type AuthUser = typeof authClient.$Infer.Session.user;

let pendingUser: Promise<AuthUser | null> | null = null;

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
