import { eq, isNull, ne, or, sql } from "drizzle-orm";
import type { paths } from "@/lib/api/paths";
import { db } from "@/lib/db/client";
import { archives } from "@/lib/db/schema";

type PulledArchive =
  paths["/v1/sync/pull"]["get"]["responses"][200]["content"]["application/json"]["data"]["archives"][number];

export const syncRepository = {
  selectUnsyncedArchives(limit: number) {
    return db
      .select({
        id: archives.id,
        timerId: archives.timerId,
        startAt: archives.startAt,
        endAt: archives.endAt,
        updatedAt: archives.updatedAt,
      })
      .from(archives)
      .where(
        or(
          isNull(archives.syncedUpdatedAt),
          ne(archives.syncedUpdatedAt, archives.updatedAt)
        )
      )
      .limit(limit)
      .all();
  },
  // 送った時点の updated_at を印にする。送信中に記録が更新されていれば印とずれ、次の同期で送り直される
  markArchivesSynced(sent: { id: string; updatedAt: Date }[]) {
    db.transaction((tx) => {
      for (const archive of sent) {
        tx.update(archives)
          .set({
            syncedUpdatedAt: archive.updatedAt,
            // $onUpdate による updated_at の書き換えを防ぎ、記録の更新日時を保つ
            updatedAt: sql`${archives.updatedAt}`,
          })
          .where(eq(archives.id, archive.id))
          .run();
      }
    });
  },
  upsertPulledArchives(pulled: PulledArchive[]) {
    if (pulled.length === 0) {
      return;
    }
    db.insert(archives)
      .values(
        pulled.map((archive) => {
          const updatedAt = new Date(archive.updatedAt);
          return {
            id: archive.id,
            timerId: archive.timerId,
            startAt: new Date(archive.startAt),
            endAt: new Date(archive.endAt),
            updatedAt,
            syncedUpdatedAt: updatedAt,
          };
        })
      )
      .onConflictDoUpdate({
        target: archives.id,
        set: {
          timerId: sql`excluded.timer_id`,
          startAt: sql`excluded.start_at`,
          endAt: sql`excluded.end_at`,
          updatedAt: sql`excluded.updated_at`,
          syncedUpdatedAt: sql`excluded.synced_updated_at`,
        },
        // 端末の記録のほうが新しければ残し、次の push でサーバーへ送る
        setWhere: sql`${archives.updatedAt} < excluded.updated_at`,
      })
      .run();
  },
};
