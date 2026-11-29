import { Hono } from "hono";
import { describeRoute, resolver } from "hono-openapi";
import requireAuth, {
  type RequireAuthVariables,
} from "../../middleware/require-auth";
import { validateRequest } from "../../middleware/validate-request";
import { errorResponseSchema } from "../../schemas/error";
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
      400: {
        description: "リクエスト不正",
        content: {
          "application/json": {
            schema: resolver(errorResponseSchema),
          },
        },
      },
      401: {
        description: "未認証",
        content: {
          "application/json": {
            schema: resolver(errorResponseSchema),
          },
        },
      },
      500: {
        description: "サーバーエラー",
        content: {
          "application/json": {
            schema: resolver(errorResponseSchema),
          },
        },
      },
    },
  }),
  requireAuth,
  validateRequest("json", postPushTokenJsonSchema),
  async (c) => {
    const pushToken = await upsertPushToken(
      c.get("db"),
      c.get("userId"),
      c.req.valid("json").token
    );
    return c.json({ data: { pushToken } });
  }
);

export default app;
