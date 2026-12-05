import { and, eq, isNotNull } from "drizzle-orm";
import type { DbClient } from "../db/client";
import { accounts } from "../db/schema";
import { getAppleClientSecret } from "./apple-client-secret";

const APPLE_REVOKE_URL = "https://appleid.apple.com/auth/revoke";

/**
 * アカウントの削除の前に、Sign in with Apple のトークンを取り消す（Apple の審査の要件）。
 * 取り消しに失敗しても、利用者が削除できなくならないよう例外を投げずにログへ残す。
 */
export async function revokeAppleToken(
  db: DbClient,
  env: CloudflareBindings,
  userId: string
) {
  try {
    const [appleAccount] = await db
      .select({ refreshToken: accounts.refreshToken })
      .from(accounts)
      .where(
        and(
          eq(accounts.userId, userId),
          eq(accounts.providerId, "apple"),
          isNotNull(accounts.refreshToken)
        )
      )
      .limit(1);
    if (!appleAccount?.refreshToken) {
      return;
    }
    const response = await fetch(APPLE_REVOKE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.APPLE_CLIENT_ID,
        client_secret: await getAppleClientSecret(env),
        token: appleAccount.refreshToken,
        token_type_hint: "refresh_token",
      }),
    });
    if (!response.ok) {
      console.error("Apple token revocation failed", {
        status: response.status,
      });
    }
  } catch (error) {
    console.error("Apple token revocation failed", error);
  }
}
