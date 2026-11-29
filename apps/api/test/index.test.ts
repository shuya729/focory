import { afterEach, describe, expect, it, vi } from "vitest";
import app from "../src/index";

const mocks = vi.hoisted(() => ({ insertContact: vi.fn() }));
vi.mock("../src/features/contacts/repository", () => ({
  insertContact: mocks.insertContact,
}));
vi.mock("../src/lib/db/client", () => ({ createDb: vi.fn(() => ({})) }));
vi.mock("../src/lib/redis/client", () => ({ createRedis: vi.fn(() => ({})) }));
vi.mock("../src/lib/auth/client", () => ({
  createAuth: vi.fn(() => ({ handler: () => new Response("auth response") })),
}));

describe("API アプリの組み立て", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("認証ルートを認証クライアントへ渡す", async () => {
    const response = await app.request(
      "/v1/auth/session",
      {},
      { CORS_ORIGIN: "https://example.com" }
    );
    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toBe("auth response");
  });

  it("実際のアプリに共通エラーハンドラーが登録されている", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.insertContact.mockRejectedValue(
      new Error("private database details")
    );
    const response = await app.request(
      "/v1/contacts",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "山田",
          email: null,
          content: "問い合わせ",
        }),
      },
      { CORS_ORIGIN: "https://example.com" }
    );
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Internal server error",
    });
  });
});
