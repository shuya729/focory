import { Hono } from "hono";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import contactsRoute from "../../../src/features/contacts/route";
import { postContactResponseSchema } from "../../../src/features/contacts/schemas";
import { handleError } from "../../../src/middleware/handle-error";

const mocks = vi.hoisted(() => ({ insertContact: vi.fn() }));
vi.mock("../../../src/features/contacts/repository", () => ({
  insertContact: mocks.insertContact,
}));

describe("POST /v1/contacts", () => {
  let app: Hono<{
    Variables: {
      db: unknown;
    };
  }>;

  beforeEach(() => {
    app = new Hono<{
      Variables: {
        db: unknown;
      };
    }>();
    app.use("*", async (c, next) => {
      c.set("db", {} as never);
      await next();
    });
    app.basePath("/v1").route("/contacts", contactsRoute);
    app.onError(handleError);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("不正な body なら 400 を返す", async () => {
    const response = await app.request("/v1/contacts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "山田 太郎",
        email: "invalid-email",
        content: "問い合わせ内容です。",
      }),
    });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid request",
    });
    expect(mocks.insertContact).not.toHaveBeenCalled();
  });

  it("妥当な body なら保存した問い合わせを返す", async () => {
    mocks.insertContact.mockResolvedValue({
      id: "018f7c31-0f58-7dc7-a7fb-70f802b6b901",
      name: "山田 太郎",
      email: null,
      content: "問い合わせ内容です。",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    });

    const response = await app.request("/v1/contacts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "山田 太郎",
        email: null,
        content: "問い合わせ内容です。",
      }),
    });

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(postContactResponseSchema.safeParse(body).success).toBe(true);
    expect(body).toEqual({
      data: {
        contact: {
          id: "018f7c31-0f58-7dc7-a7fb-70f802b6b901",
          name: "山田 太郎",
          email: null,
          content: "問い合わせ内容です。",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      },
    });
  });
  it("DB が失敗した場合は共通ハンドラーが 500 を返す", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.insertContact.mockRejectedValue(
      new Error("private database details")
    );
    const response = await app.request("/v1/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "山田",
        email: null,
        content: "問い合わせ",
      }),
    });
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Internal server error",
    });
  });
});
