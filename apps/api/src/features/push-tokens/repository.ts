import { eq } from "drizzle-orm/pg-core/expressions";
import { type DbClient, takeFirstRow } from "../../lib/db/client";
import { pushTokens } from "../../lib/db/schema";

export async function upsertPushToken(
  db: DbClient,
  sessionId: string,
  token: string
) {
  const updatedAt = new Date();
  const rows = await db
    .insert(pushTokens)
    .values({ token, sessionId, updatedAt })
    .onConflictDoUpdate({
      target: pushTokens.token,
      set: { sessionId, updatedAt },
    })
    .returning({ token: pushTokens.token });
  return takeFirstRow(rows);
}

export function findPushTokensBySessionId(db: DbClient, sessionId: string) {
  return db
    .select({ token: pushTokens.token })
    .from(pushTokens)
    .where(eq(pushTokens.sessionId, sessionId));
}

export async function deletePushToken(db: DbClient, token: string) {
  await db.delete(pushTokens).where(eq(pushTokens.token, token));
}
