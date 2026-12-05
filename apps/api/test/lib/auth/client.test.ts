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
