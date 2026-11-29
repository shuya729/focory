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
import { PushNotificationsService } from "../push-notifications/service";
import { DrizzlePushTokensRepository } from "../push-tokens/repository";
import { MESSAGE_RATE_LIMIT } from "./constants";
import { DrizzleMessagesRepository } from "./repository";
import { postMessageJsonSchema, postMessageResponseSchema } from "./schemas";
import { MessagesService } from "./service";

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
    const db = c.get("db");
    const userId = c.get("userId");
    const json = c.req.valid("json");
    const service = new MessagesService({
      repository: new DrizzleMessagesRepository(db),
      textGenerator: new LlmClient({
        apiKey: c.env.GCP_API_KEY,
        location: c.env.GCP_LOCATION,
        projectId: c.env.GCP_PROJECT_ID,
        modelId: c.env.LLM_MODEL_ID,
      }),
      pushNotifier: new PushNotificationsService({
        tokenStore: new DrizzlePushTokensRepository(db),
        pushSender: new ExpoPushClient({ sendUrl: c.env.EXPO_PUSH_SEND_URL }),
      }),
    });
    const message = await service.createMessage(userId, json);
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
