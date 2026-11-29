import { Hono } from "hono";
import { describe, expect, it, vi } from "vitest";
import {
  type OptionalAuthVariables,
  optionalAuth,
} from "../../src/middleware/optional-auth";

const createApp = (session: { user: { id: string } } | null) => {
  const app = new Hono<{ Variables: OptionalAuthVariables }>();
  app.use("*", async (c, next) => {
    c.set("auth", {
      api: { getSession: vi.fn(async () => session) },
    } as never);
    await next();
  });
  app.use("*", optionalAuth);
  app.get("/", (c) => c.json({ userId: c.get("userId") ?? null }));
  return app;
};

describe("optionalAuth", () => {
  it("セッションがあればユーザー ID を設定する", async () => {
    const app = createApp({ user: { id: "user-1" } });

    const response = await app.request("/");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ userId: "user-1" });
  });

  it("セッションがなくても拒否せず後続へ通す", async () => {
    const app = createApp(null);

    const response = await app.request("/");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ userId: null });
  });
});
