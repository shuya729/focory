import z from "zod";

export const SYNC_PUSH_MAX_ARCHIVES = 500;
export const SYNC_PULL_MAX_LIMIT = 500;

export const syncCursorCodec = z.codec(
  z.base64url(),
  z.object({ version: z.number().int().nonnegative(), id: z.uuid() }),
  {
    decode: (cursor, ctx) => {
      try {
        return JSON.parse(
          new TextDecoder().decode(z.util.base64urlToUint8Array(cursor))
        );
      } catch {
        ctx.issues.push({
          code: "invalid_format",
          format: "json",
          input: cursor,
        });
        return z.NEVER;
      }
    },
    encode: (cursor) =>
      z.util.uint8ArrayToBase64url(
        new TextEncoder().encode(JSON.stringify(cursor))
      ),
  }
);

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
  archives: z
    .array(syncArchiveSchema)
    .min(1)
    .max(SYNC_PUSH_MAX_ARCHIVES)
    // 1回の upsert で同じ行を2回更新すると Postgres がエラーにするため、入力の段階で断る
    .refine(
      (archives) =>
        new Set(archives.map((archive) => archive.id)).size === archives.length,
      { message: "archives must not contain duplicate ids" }
    ),
});

export const getSyncPullQuerySchema = z.object({
  cursor: syncCursorCodec.optional(),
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
  }),
  // ページングと違い、最後のページでも次回の同期の起点として cursor を返す
  meta: z.object({
    cursor: z.string().nullable(),
    hasMore: z.boolean(),
  }),
});

export type SyncArchive = z.infer<typeof syncArchiveSchema>;
export type SyncCursor = z.output<typeof syncCursorCodec>;
