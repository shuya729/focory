import { and, gte, lt } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { archives } from "@/lib/db/schema";

export const archiveRepository = {
  // 期間に一部でも重なる記録を、実行せずにクエリとして返す
  selectRecordsInRange(start: Date, end: Date) {
    return db
      .select({ startAt: archives.startAt, endAt: archives.endAt })
      .from(archives)
      .where(and(gte(archives.endAt, start), lt(archives.startAt, end)));
  },
};
