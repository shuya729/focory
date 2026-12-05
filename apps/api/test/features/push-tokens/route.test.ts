import { Hono } from "hono";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import pushTokensRoute from "../../../src/features/push-tokens/route";
import { postPushTokenResponseSchema } from "../../../src/features/push-tokens/schemas";
import { handleError } from "../../../src/middleware/handle-error";

const mocks = vi.hoisted(() => ({ upsertPushToken: vi.fn() }));
vi.mock("../../../src/features/push-tokens/repository", () => ({
  upsertPushToken: mocks.upsertPushToken,
}));

describe("POST /v1/push-tokens", () => {
  let app: Hono<{
    Variables: {
      auth: unknown;
      db: unknown;
    };
  }>;
  let session: { session: { id: string }; user: { id: string } } | null;

  beforeEach(() => {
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
      };
    }>();
    app.use("*", async (c, next) => {
      c.set("auth", {
        api: {
          getSession: vi.fn(async () => session),
        },
      } as never);
      c.set("db", {} as never);
      await next();
    });
    app.basePath("/v1").route("/push-tokens", pushTokensRoute);
    app.onError(handleError);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("未認証なら 401 を返す", async () => {
    session = null;

    const response = await app.request("/v1/push-tokens", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        token: "ExponentPushToken[abc123]",
      }),
    });

    expect(response.status).toBe(401);
    expect(mocks.upsertPushToken).not.toHaveBeenCalled();
  });

  it("妥当な body ならリクエストしたセッションの token として保存して返す", async () => {
    mocks.upsertPushToken.mockResolvedValue({
      token: "ExponentPushToken[abc123]",
    });

    const response = await app.request("/v1/push-tokens", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        token: "ExponentPushToken[abc123]",
      }),
    });

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(mocks.upsertPushToken).toHaveBeenCalledWith(
      {},
      "session-1",
      "ExponentPushToken[abc123]"
    );
    expect(postPushTokenResponseSchema.safeParse(body).success).toBe(true);
    expect(body).toEqual({
      data: {
        pushToken: {
          token: "ExponentPushToken[abc123]",
        },
      },
    });
  });
  it("DB が失敗した場合は共通ハンドラーが 500 を返す", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.upsertPushToken.mockRejectedValue(new Error("private details"));
    const response = await app.request("/v1/push-tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: "ExponentPushToken[abc123]" }),
    });
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Internal server error",
    });
  });
  it("不正な token なら共通ハンドラーが 400 を返す", async () => {
    const response = await app.request("/v1/push-tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: "invalid-token" }),
    });
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid request",
    });
    expect(mocks.upsertPushToken).not.toHaveBeenCalled();
  });
});
