import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";
import { v7 } from "uuid";

export const timers = sqliteTable("timers", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => v7()),
  durationSec: integer("duration_sec").notNull(),
  elapsedSec: integer("elapsed_sec").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`)
    .$onUpdate(() => new Date()),
});

export const archives = sqliteTable(
  "archives",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => v7()),
    // 他の端末から取り込んだ記録のタイマーはこの端末にないため、外部キーにしない
    timerId: text("timer_id"),
    startAt: integer("start_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    endAt: integer("end_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`)
      .$onUpdate(() => new Date()),
    // 最後にサーバーへ送った（または取り込んだ）ときの updated_at。updated_at と違えば未送信
    syncedUpdatedAt: integer("synced_updated_at", { mode: "timestamp" }),
  },
  (table) => [
    // 列名を表名で修飾すると、テーブルを作り直すマイグレーションのリネームで壊れる
    check("start_at_before_end_at", sql`"start_at" <= "end_at"`),
    index("archives_timer_id_idx").on(table.timerId),
    index("archives_start_at_idx").on(table.startAt),
    index("archives_end_at_idx").on(table.endAt),
  ]
);
