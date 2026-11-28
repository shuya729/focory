import { desc } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { archives } from "@/lib/db/schema";

export const archiveRepository = {
  selectRecords() {
    return db
      .select({ startAt: archives.startAt, endAt: archives.endAt })
      .from(archives)
      .orderBy(desc(archives.startAt));
  },
};
