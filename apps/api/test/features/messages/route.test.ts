import {
  createExecutionContext,
  waitOnExecutionContext,
} from "cloudflare:test";
import { Hono } from "hono";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TextGenerationError } from "../../../src/errors";
import messagesRoute from "../../../src/features/messages/route";
import { postMessageResponseSchema } from "../../../src/features/messages/schemas";
import { LlmClient } from "../../../src/lib/llm/client";
import { handleError } from "../../../src/middleware/handle-error";

const mocks = vi.hoisted(() => ({
  insertMessage: vi.fn(),
  sendPushNotificationToSession: vi.fn(),
}));
vi.mock("../../../src/features/messages/repository", () => ({
  insertMessage: mocks.insertMessage,
}));
vi.mock("../../../src/features/push-notifications/service", () => ({
  sendPushNotificationToSession: mocks.sendPushNotificationToSession,
}));

const evalScript = vi.fn();

const env = {
  EXPO_PUSH_SEND_URL: "https://example.com/push/send",
  GCP_API_KEY: "test-key",
  GCP_LOCATION: "global",
  GCP_PROJECT_ID: "test-project",
  LLM_MODEL_ID: "gemini-2.5-flash-lite",
} as CloudflareBindings;

describe("POST /v1/messages", () => {
  let app: Hono<{
    Variables: {
      auth: unknown;
      db: unknown;
      redis: unknown;
    };
  }>;
  let session: { session: { id: string }; user: { id: string } } | null;

  beforeEach(() => {
    evalScript.mockReset().mockResolvedValue([99, 100]);
    session = {
      session: { id: "session-1" },
      user: {
        id: "user-1",
      },
    };

    app = new Hono<{
      Variables: {
        auth: unknown;
        db: unknown;
        redis: unknown;
      };
    }>();
    app.use("*", async (c, next) => {
      c.set("auth", {
        api: {
          getSession: vi.fn(async () => session),
        },
      } as never);
      c.set("db", {} as never);
      c.set("redis", { evalsha: evalScript });
      await next();
    });
    app.basePath("/v1").route("/messages", messagesRoute);
    app.onError(handleError);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("不正な body なら 400 を返す", async () => {
    const generateText = vi.spyOn(LlmClient.prototype, "generateText");

    const response = await app.request(
      "/v1/messages",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          timerId: "018f7c31-0f58-7dc7-a7fb-70f802b6b901",
          type: "finish",
          behavior: "supporter",
          durationSec: 600,
          elapsedSec: 900,
        }),
      },
      env
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid request",
    });
    expect(generateText).not.toHaveBeenCalled();
    expect(evalScript).not.toHaveBeenCalled();
  });

  it("妥当な body なら生成して保存したメッセージを返す", async () => {
    vi.spyOn(LlmClient.prototype, "generateText").mockResolvedValue(
      "よく進みました。この流れをそのまま次の一手につなげましょう。"
    );
    mocks.insertMessage.mockResolvedValue({
      id: "018f7c31-0f58-7dc7-a7fb-70f802b6b901",
      timerId: "018f7c31-0f58-7dc7-a7fb-70f802b6b902",
      type: "finish",
      content: "よく進みました。この流れをそのまま次の一手につなげましょう。",
      objective: "開発を進める",
      purpose: "デモ準備",
      behavior: "supporter",
      durationSec: 1500,
      elapsedSec: 1500,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    });

    const response = await app.request(
      "/v1/messages",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          timerId: "018f7c31-0f58-7dc7-a7fb-70f802b6b902",
          type: "finish",
          objective: "開発を進める",
          purpose: "デモ準備",
          behavior: "supporter",
          durationSec: 1500,
          elapsedSec: 1500,
        }),
      },
      env
    );

    expect(response.status).toBe(200);
    expect(evalScript).toHaveBeenCalledWith(
      expect.any(String),
      expect.arrayContaining([expect.stringContaining(":user-1:")]),
      [100, expect.any(Number), 18_000_000, 1]
    );
    const body = await response.json();
    expect(postMessageResponseSchema.safeParse(body).success).toBe(true);
    expect(body).toEqual({
      data: {
        message: {
          id: "018f7c31-0f58-7dc7-a7fb-70f802b6b901",
          timerId: "018f7c31-0f58-7dc7-a7fb-70f802b6b902",
          type: "finish",
          content:
            "よく進みました。この流れをそのまま次の一手につなげましょう。",
          objective: "開発を進める",
          purpose: "デモ準備",
          behavior: "supporter",
          durationSec: 1500,
          elapsedSec: 1500,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      },
    });
  });
  it("stop では通知の完了を待たずに返し、通知は実行コンテキストで続ける", async () => {
    vi.spyOn(LlmClient.prototype, "generateText").mockResolvedValue(
      "少し区切れました。"
    );
    mocks.insertMessage.mockResolvedValue({
      id: "018f7c31-0f58-7dc7-a7fb-70f802b6b901",
      timerId: "018f7c31-0f58-7dc7-a7fb-70f802b6b902",
      type: "stop",
      content: "少し区切れました。",
      objective: null,
      purpose: null,
      behavior: "supporter",
      durationSec: 600,
      elapsedSec: 300,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    let finishNotification: () => void = () => undefined;
    mocks.sendPushNotificationToSession.mockReturnValue(
      new Promise<void>((resolve) => {
        finishNotification = resolve;
      })
    );
    const executionContext = createExecutionContext();

    const response = await app.request(
      "/v1/messages",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timerId: "018f7c31-0f58-7dc7-a7fb-70f802b6b902",
          type: "stop",
          behavior: "supporter",
          durationSec: 600,
          elapsedSec: 300,
        }),
      },
      env,
      executionContext
    );

    expect(response.status).toBe(200);
    expect(mocks.sendPushNotificationToSession).toHaveBeenCalledWith(
      expect.anything(),
      "session-1",
      { title: "Focory", body: "少し区切れました。" }
    );
    finishNotification();
    await waitOnExecutionContext(executionContext);
  });
  it("未認証なら共通ハンドラーが 401 を返す", async () => {
    session = null;
    const generateText = vi.spyOn(LlmClient.prototype, "generateText");
    const response = await app.request("/v1/messages", { method: "POST" }, env);
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
    expect(generateText).not.toHaveBeenCalled();
    expect(evalScript).not.toHaveBeenCalled();
  });

  it.each([
    [
      new TextGenerationError("Failed to generate text", {
        cause: new Error("private upstream details"),
      }),
      502,
      "Failed to generate message",
    ],
    [new Error("LLM is not configured"), 500, "Internal server error"],
  ])("生成エラーを共通ハンドラーが HTTP %i へ変換する", async (error, status, message) => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(LlmClient.prototype, "generateText").mockRejectedValue(error);
    const response = await app.request(
      "/v1/messages",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timerId: "018f7c31-0f58-7dc7-a7fb-70f802b6b902",
          type: "stop",
          behavior: "supporter",
          durationSec: 600,
          elapsedSec: 300,
        }),
      },
      env
    );
    expect(response.status).toBe(status);
    await expect(response.json()).resolves.toEqual({ error: message });
    expect(mocks.insertMessage).not.toHaveBeenCalled();
    expect(evalScript).toHaveBeenCalledTimes(1);
  });

  it("保存失敗を共通ハンドラーが 500 へ変換する", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(LlmClient.prototype, "generateText").mockResolvedValue(
      "生成したメッセージ"
    );
    mocks.insertMessage.mockRejectedValue(
      new Error("private database details")
    );
    const response = await app.request(
      "/v1/messages",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timerId: "018f7c31-0f58-7dc7-a7fb-70f802b6b902",
          type: "stop",
          behavior: "supporter",
          durationSec: 600,
          elapsedSec: 300,
        }),
      },
      env
    );
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Internal server error",
    });
  });
  it.each([
    {
      name: "制限超過",
      result: [-1, 100],
      status: 429,
      message: "Too many requests",
    },
    {
      name: "Redis 障害",
      result: new Error("private Redis details"),
      status: 500,
      message: "Internal server error",
    },
  ])("$name なら service を呼ばず $status を返す", async ({
    result,
    status,
    message,
  }) => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    if (result instanceof Error) {
      evalScript.mockRejectedValue(result);
    } else {
      evalScript.mockResolvedValue(result);
    }
    const generateText = vi.spyOn(LlmClient.prototype, "generateText");
    const response = await app.request(
      "/v1/messages",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timerId: "018f7c31-0f58-7dc7-a7fb-70f802b6b902",
          type: "finish",
          behavior: "supporter",
          durationSec: 600,
          elapsedSec: 300,
        }),
      },
      env
    );
    expect(response.status).toBe(status);
    await expect(response.json()).resolves.toEqual({ error: message });
    expect(generateText).not.toHaveBeenCalled();
    expect(evalScript).toHaveBeenCalledWith(
      expect.any(String),
      expect.arrayContaining([expect.stringContaining(":user-1:")]),
      [100, expect.any(Number), 18_000_000, 1]
    );
  });
});
