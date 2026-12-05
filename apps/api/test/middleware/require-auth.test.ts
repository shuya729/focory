import { Hono } from "hono";
import { describe, expect, it, vi } from "vitest";
import { handleError } from "../../src/middleware/handle-error";
import {
  type RequireAuthVariables,
  requireAuth,
} from "../../src/middleware/require-auth";

const createApp = (
  session: { session: { id: string }; user: { id: string } } | null
) => {
  const app = new Hono<{ Variables: RequireAuthVariables }>();
  app.use("*", async (c, next) => {
    c.set("auth", {
      api: { getSession: vi.fn(async () => session) },
    } as never);
    await next();
  });
  app.use("*", requireAuth);
  app.get("/", (c) =>
    c.json({ sessionId: c.get("sessionId"), userId: c.get("userId") })
  );
  app.onError(handleError);
  return app;
};

describe("requireAuth", () => {
  it("セッションがあればセッション ID とユーザー ID を設定する", async () => {
    const app = createApp({
      session: { id: "session-1" },
      user: { id: "user-1" },
    });

    const response = await app.request("/");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      sessionId: "session-1",
      userId: "user-1",
    });
  });

  it("セッションがなければ 401 を返す", async () => {
    const app = createApp(null);

    const response = await app.request("/");

    expect(response.status).toBe(401);
  });
});
