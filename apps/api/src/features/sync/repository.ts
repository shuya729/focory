import { and, asc, eq, sql } from "drizzle-orm";
import { type DbClient, takeFirstRow } from "../../lib/db/client";
import { archives, syncStates } from "../../lib/db/schema";
import type { SyncArchive, SyncCursor } from "./schemas";

/**
 * 端末の記録を、更新日時が新しいものだけ保存する。
 * 番号の採番で sync_states の行をロックし、同じユーザーの書き込みを順番に処理する。
 * これにより、番号が小さいのに後からコミットされる行が生まれず、pull が取りこぼさない。
 */
export async function pushArchives(
  db: DbClient,
  userId: string,
  changes: SyncArchive[]
) {
  await db.transaction(async (tx) => {
    const { version } = takeFirstRow(
      await tx
        .insert(syncStates)
        .values({ userId, version: 1 })
        .onConflictDoUpdate({
          target: syncStates.userId,
          set: { version: sql`${syncStates.version} + 1` },
        })
        .returning({ version: syncStates.version })
    );
    await tx
      .insert(archives)
      .values(
        changes.map((change) => ({
          id: change.id,
          userId,
          timerId: change.timerId,
          startAt: new Date(change.startAt),
          endAt: new Date(change.endAt),
          clientUpdatedAt: new Date(change.updatedAt),
          version,
        }))
      )
      .onConflictDoUpdate({
        target: archives.id,
        set: {
          timerId: sql`excluded.timer_id`,
          startAt: sql`excluded.start_at`,
          endAt: sql`excluded.end_at`,
          clientUpdatedAt: sql`excluded.client_updated_at`,
          version: sql`excluded.version`,
          updatedAt: new Date(),
        },
        // 他のユーザーの行は上書きせず、同じ行は更新日時が新しいほうを残す
        setWhere: sql`${archives.userId} = excluded.user_id and ${archives.clientUpdatedAt} < excluded.client_updated_at`,
      });
  });
}

/**
 * カーソルより後の行を (番号, ID) の順に返す。
 * 1回の push の行は同じ番号になるため、番号だけでなく ID も比べてページの途中から続ける。
 */
export function findArchivesAfterCursor(
  db: DbClient,
  userId: string,
  cursor: SyncCursor | undefined,
  limit: number
) {
  return db
    .select({
      id: archives.id,
      timerId: archives.timerId,
      startAt: archives.startAt,
      endAt: archives.endAt,
      updatedAt: archives.clientUpdatedAt,
      version: archives.version,
    })
    .from(archives)
    .where(
      and(
        eq(archives.userId, userId),
        cursor
          ? sql`(${archives.version}, ${archives.id}) > (${cursor.version}, ${cursor.id}::uuid)`
          : undefined
      )
    )
    .orderBy(asc(archives.version), asc(archives.id))
    .limit(limit);
}
