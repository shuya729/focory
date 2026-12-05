import z from "zod";

export const SYNC_PUSH_MAX_ARCHIVES = 500;
export const SYNC_PULL_MAX_LIMIT = 500;

// カーソルは「番号.行の ID」。端末は中身を気にせず文字列として保存する
const CURSOR_REGEX =
  /^(\d+)\.([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

export const syncArchiveSchema = z
  .object({
    id: z.uuid(),
    timerId: z.uuid().nullable(),
    startAt: z.iso.datetime(),
    endAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .refine(
    (archive) => Date.parse(archive.startAt) <= Date.parse(archive.endAt),
    {
      message: "startAt must be less than or equal to endAt",
      path: ["endAt"],
    }
  );

export const postSyncPushJsonSchema = z.object({
  archives: z.array(syncArchiveSchema).min(1).max(SYNC_PUSH_MAX_ARCHIVES),
});

export const getSyncPullQuerySchema = z.object({
  cursor: z
    .string()
    .regex(CURSOR_REGEX)
    .transform((cursor) => {
      const [, version = "", id = ""] = CURSOR_REGEX.exec(cursor) ?? [];
      return { version: Number(version), id };
    })
    .optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(SYNC_PULL_MAX_LIMIT)
    .default(SYNC_PULL_MAX_LIMIT),
});

export const getSyncPullResponseSchema = z.object({
  data: z.object({
    archives: z.array(syncArchiveSchema),
    cursor: z.string().nullable(),
    hasMore: z.boolean(),
  }),
});

export type SyncArchive = z.infer<typeof syncArchiveSchema>;
export interface SyncCursor {
  id: string;
  version: number;
}
