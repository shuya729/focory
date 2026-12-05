import { Hono } from "hono";
import { describeRoute, resolver } from "hono-openapi";
import {
  type RequireAuthVariables,
  requireAuth,
} from "../../middleware/require-auth";
import { validateRequest } from "../../middleware/validate-request";
import { errorResponse } from "../../schemas/error";
import { upsertPushToken } from "./repository";
import {
  postPushTokenJsonSchema,
  postPushTokenResponseSchema,
} from "./schemas";

const app = new Hono<{
  Variables: RequireAuthVariables;
}>().post(
  "/",
  describeRoute({
    tags: ["Push Tokens"],
    summary: "プッシュトークンを登録",
    security: [{ cookieAuth: [] }],
    responses: {
      200: {
        description: "登録済みまたは更新済みのプッシュトークン",
        content: {
          "application/json": {
            schema: resolver(postPushTokenResponseSchema),
          },
        },
      },
      400: errorResponse("リクエスト不正"),
      401: errorResponse("未認証"),
      500: errorResponse("サーバーエラー"),
    },
  }),
  requireAuth,
  validateRequest("json", postPushTokenJsonSchema),
  async (c) => {
    const pushToken = await upsertPushToken(
      c.get("db"),
      c.get("sessionId"),
      c.req.valid("json").token
    );
    return c.json({ data: { pushToken } });
  }
);

export default app;
