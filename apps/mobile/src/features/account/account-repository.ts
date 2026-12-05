import { db } from "@/lib/db/client";
import { archives, timers } from "@/lib/db/schema";

export const accountRepository = {
  deleteLocalRecords() {
    db.transaction((tx) => {
      tx.delete(archives).run();
      tx.delete(timers).run();
    });
  },
};
