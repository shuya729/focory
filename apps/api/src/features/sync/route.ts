import { Hono } from "hono";
import { describeRoute, resolver } from "hono-openapi";
import {
  type RequireAuthVariables,
  rejectAnonymous,
  requireAuth,
} from "../../middleware/require-auth";
import { validateRequest } from "../../middleware/validate-request";
import { errorResponse } from "../../schemas/error";
import { findArchivesAfterCursor, pushArchives } from "./repository";
import {
  getSyncPullQuerySchema,
  getSyncPullResponseSchema,
  postSyncPushJsonSchema,
  syncCursorCodec,
} from "./schemas";

const app = new Hono<{
  Variables: RequireAuthVariables;
}>()
  .post(
    "/push",
    describeRoute({
      tags: ["Sync"],
      summary: "端末の記録を保存",
      description:
        "同じ行は更新日時が新しいものだけを保存する。2xx なら送った行はすべて処理済み",
      security: [{ cookieAuth: [] }],
      responses: {
        204: { description: "保存済み" },
        400: errorResponse("リクエスト不正"),
        401: errorResponse("未認証"),
        403: errorResponse("匿名ユーザー"),
        500: errorResponse("サーバーエラー"),
      },
    }),
    requireAuth,
    rejectAnonymous,
    validateRequest("json", postSyncPushJsonSchema),
    async (c) => {
      await pushArchives(
        c.get("db"),
        c.get("userId"),
        c.req.valid("json").archives
      );
      return c.body(null, 204);
    }
  )
  .get(
    "/pull",
    describeRoute({
      tags: ["Sync"],
      summary: "カーソルより後に変わった記録を取得",
      security: [{ cookieAuth: [] }],
      responses: {
        200: {
          description: "変わった記録と次のカーソル",
          content: {
            "application/json": {
              schema: resolver(getSyncPullResponseSchema),
            },
          },
        },
        400: errorResponse("リクエスト不正"),
        401: errorResponse("未認証"),
        403: errorResponse("匿名ユーザー"),
        500: errorResponse("サーバーエラー"),
      },
    }),
    requireAuth,
    rejectAnonymous,
    validateRequest("query", getSyncPullQuerySchema),
    async (c) => {
      const { cursor, limit } = c.req.valid("query");
      // 1件多く取り、続きがあるかを判定する
      const rows = await findArchivesAfterCursor(
        c.get("db"),
        c.get("userId"),
        cursor,
        limit + 1
      );
      const page = rows.slice(0, limit);
      // 変更がなければ、受け取った位置から次回も読む
      const nextCursor = page.at(-1) ?? cursor;
      return c.json({
        data: {
          archives: page.map(({ id, timerId, startAt, endAt, updatedAt }) => ({
            id,
            timerId,
            startAt: startAt.toISOString(),
            endAt: endAt.toISOString(),
            updatedAt: updatedAt.toISOString(),
          })),
        },
        meta: {
          cursor: nextCursor
            ? syncCursorCodec.encode({
                version: nextCursor.version,
                id: nextCursor.id,
              })
            : null,
          hasMore: rows.length > limit,
        },
      });
    }
  );

export default app;
