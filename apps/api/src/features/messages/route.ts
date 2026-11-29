import { Hono } from "hono";
import { describeRoute, resolver } from "hono-openapi";
import { ExpoPushClient } from "../../lib/expo-push/client";
import { LlmClient } from "../../lib/llm/client";
import { createRateLimit } from "../../middleware/rate-limit";
import requireAuth, {
  type RequireAuthVariables,
} from "../../middleware/require-auth";
import { validateRequest } from "../../middleware/validate-request";
import { errorResponseSchema } from "../../schemas/error";
import { MESSAGE_RATE_LIMIT } from "./constants";
import { postMessageJsonSchema, postMessageResponseSchema } from "./schemas";
import { createMessage } from "./service";

const app = new Hono<{
  Bindings: CloudflareBindings;
  Variables: RequireAuthVariables;
}>().post(
  "/",
  describeRoute({
    tags: ["Messages"],
    summary: "パーソナライズされたメッセージを生成して保存",
    security: [{ cookieAuth: [] }],
    responses: {
      200: {
        description: "生成されたメッセージ",
        content: {
          "application/json": {
            schema: resolver(postMessageResponseSchema),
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
      429: {
        description: "ユーザーごとの100回 / 5時間の近似レート制限を超過",
        content: {
          "application/json": { schema: resolver(errorResponseSchema) },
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
      502: {
        description: "メッセージ生成失敗",
        content: {
          "application/json": {
            schema: resolver(errorResponseSchema),
          },
        },
      },
    },
  }),
  requireAuth,
  validateRequest("json", postMessageJsonSchema),
  createRateLimit(MESSAGE_RATE_LIMIT),
  async (c) => {
    const message = await createMessage(
      {
        db: c.get("db"),
        llmClient: new LlmClient({
          apiKey: c.env.GCP_API_KEY,
          location: c.env.GCP_LOCATION,
          projectId: c.env.GCP_PROJECT_ID,
          modelId: c.env.LLM_MODEL_ID,
        }),
        pushClient: new ExpoPushClient({ sendUrl: c.env.EXPO_PUSH_SEND_URL }),
      },
      c.get("userId"),
      c.req.valid("json")
    );
    return c.json({
      data: {
        message: {
          ...message,
          createdAt: message.createdAt.toISOString(),
          updatedAt: message.updatedAt.toISOString(),
        },
      },
    });
  }
);

export default app;
