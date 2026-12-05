import { beforeEach, expect, it, vi } from "vitest";
import { createAuth } from "../../../src/lib/auth/client";
import type { DbClient } from "../../../src/lib/db/client";
import { messages } from "../../../src/lib/db/schema";
import type { RedisClient } from "../../../src/lib/redis/client";

const mocks = vi.hoisted(() => ({
  anonymous: vi.fn(),
  update: vi.fn(),
  set: vi.fn(),
  where: vi.fn(),
  getAppleClientSecret: vi.fn(),
  revokeAppleToken: vi.fn(),
}));
vi.mock("../../../src/lib/auth/revoke-apple-token", () => ({
  revokeAppleToken: mocks.revokeAppleToken,
}));
vi.mock("../../../src/lib/auth/apple-client-secret", () => ({
  getAppleClientSecret: mocks.getAppleClientSecret,
}));
vi.mock("better-auth", () => ({ betterAuth: (options: unknown) => options }));
vi.mock("better-auth/plugins", () => ({ anonymous: mocks.anonymous }));
vi.mock("@better-auth/expo", () => ({ expo: () => ({}) }));
vi.mock("better-auth/adapters/drizzle", () => ({ drizzleAdapter: () => ({}) }));
vi.mock("drizzle-orm", async (importOriginal) => ({
  ...(await importOriginal<typeof import("drizzle-orm")>()),
  eq: (column: unknown, value: unknown) => ({ column, value }),
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.update.mockReturnValue({ set: mocks.set });
  mocks.set.mockReturnValue({ where: mocks.where });
});

it("匿名ユーザーがサインインしたら、メッセージをサインインしたユーザーへ付け替える", async () => {
  const db = { update: mocks.update } as unknown as DbClient;
  createAuth({} as CloudflareBindings, db, {} as RedisClient);
  const [{ onLinkAccount }] = mocks.anonymous.mock.calls[0] ?? [];

  await onLinkAccount({
    anonymousUser: { user: { id: "anonymous-user" }, session: {} },
    newUser: { user: { id: "new-user" }, session: {} },
  });

  expect(mocks.update).toHaveBeenCalledWith(messages);
  expect(mocks.set).toHaveBeenCalledWith({ userId: "new-user" });
  expect(mocks.where).toHaveBeenCalledWith({
    column: messages.userId,
    value: "anonymous-user",
  });
});

const createOptions = (env: Partial<CloudflareBindings>) =>
  createAuth(
    env as CloudflareBindings,
    {} as DbClient,
    {} as RedisClient
  ) as unknown as {
    socialProviders: { apple: () => Promise<unknown> };
    user: {
      deleteUser: {
        enabled: boolean;
        beforeDelete: (user: { id: string }) => Promise<void>;
      };
    };
  };

it("Apple の鍵がある環境では、鍵から作った client secret で Apple を有効にする", async () => {
  mocks.getAppleClientSecret.mockResolvedValue("signed-client-secret");
  const env = { APPLE_CLIENT_ID: "client-id", APPLE_PRIVATE_KEY: "key" };

  const apple = await createOptions(env).socialProviders.apple();

  expect(apple).toEqual({
    enabled: true,
    clientId: "client-id",
    clientSecret: "signed-client-secret",
  });
  expect(mocks.getAppleClientSecret).toHaveBeenCalledWith(env);
});

it("Apple の鍵がない環境では、署名せずに Apple を無効にする", async () => {
  const apple = await createOptions({
    APPLE_PRIVATE_KEY: "",
  }).socialProviders.apple();

  expect(apple).toMatchObject({ enabled: false });
  expect(mocks.getAppleClientSecret).not.toHaveBeenCalled();
});

it("アカウントの削除を有効にし、削除の前に Apple のトークンを取り消す", async () => {
  const env = { APPLE_CLIENT_ID: "client-id" };
  const { deleteUser } = createOptions(env).user;

  await deleteUser.beforeDelete({ id: "user-1" });

  expect(deleteUser.enabled).toBe(true);
  expect(mocks.revokeAppleToken).toHaveBeenCalledWith({}, env, "user-1");
});
