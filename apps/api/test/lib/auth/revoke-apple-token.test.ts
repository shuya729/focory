import { beforeEach, expect, it, vi } from "vitest";
import { revokeAppleToken } from "../../../src/lib/auth/revoke-apple-token";
import type { DbClient } from "../../../src/lib/db/client";

const mocks = vi.hoisted(() => ({
  rows: [] as { refreshToken: string | null }[],
  getAppleClientSecret: vi.fn(),
  fetch: vi.fn(),
  consoleError: vi.fn(),
}));
vi.mock("../../../src/lib/auth/apple-client-secret", () => ({
  getAppleClientSecret: mocks.getAppleClientSecret,
}));

const db = {
  select: () => ({
    from: () => ({ where: () => ({ limit: async () => mocks.rows }) }),
  }),
} as unknown as DbClient;
const env = { APPLE_CLIENT_ID: "client-id" } as CloudflareBindings;

beforeEach(() => {
  vi.resetAllMocks();
  mocks.rows = [{ refreshToken: "refresh-token" }];
  mocks.getAppleClientSecret.mockResolvedValue("client-secret");
  mocks.fetch.mockResolvedValue(new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", mocks.fetch);
  vi.spyOn(console, "error").mockImplementation(mocks.consoleError);
});

it("Apple のリフレッシュトークンを、client secret を付けて取り消す", async () => {
  await revokeAppleToken(db, env, "user-1");

  expect(mocks.fetch).toHaveBeenCalledTimes(1);
  const [url, init] = mocks.fetch.mock.calls[0] ?? [];
  expect(url).toBe("https://appleid.apple.com/auth/revoke");
  expect(init.method).toBe("POST");
  expect(Object.fromEntries(init.body)).toEqual({
    client_id: "client-id",
    client_secret: "client-secret",
    token: "refresh-token",
    token_type_hint: "refresh_token",
  });
});

it("Apple のアカウントがなければ何もしない", async () => {
  mocks.rows = [];

  await revokeAppleToken(db, env, "user-1");

  expect(mocks.fetch).not.toHaveBeenCalled();
  expect(mocks.getAppleClientSecret).not.toHaveBeenCalled();
});

it("Apple が失敗を返しても例外を投げず、ログに残す", async () => {
  mocks.fetch.mockResolvedValue(new Response(null, { status: 400 }));

  await expect(revokeAppleToken(db, env, "user-1")).resolves.toBeUndefined();

  expect(mocks.consoleError).toHaveBeenCalledWith(
    "Apple token revocation failed",
    { status: 400 }
  );
});

it("通信に失敗しても例外を投げず、ログに残す", async () => {
  mocks.fetch.mockRejectedValue(new TypeError("fetch failed"));

  await expect(revokeAppleToken(db, env, "user-1")).resolves.toBeUndefined();

  expect(mocks.consoleError).toHaveBeenCalledTimes(1);
});
