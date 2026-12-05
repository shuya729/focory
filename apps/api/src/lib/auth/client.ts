import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { anonymous } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import { v7 } from "uuid";
import type { DbClient } from "../db/client";
import { authSchema, messages } from "../db/schema";
import type { RedisClient } from "../redis/client";
import { getAppleClientSecret } from "./apple-client-secret";
import { revokeAppleToken } from "./revoke-apple-token";

const SECONDS_PER_DAY = 60 * 60 * 24;
const SESSION_EXPIRES_IN_SECONDS = SECONDS_PER_DAY * 90;
const SESSION_UPDATE_AGE_SECONDS = SECONDS_PER_DAY;
// Apple はサインインの結果をコールバックへ POST で返す。Cookie が付いたときに origin の検査で拒否されないよう信頼する
const APPLE_ORIGIN = "https://appleid.apple.com";

export const createAuth = (
  env: CloudflareBindings,
  db: DbClient,
  redis: RedisClient
) =>
  betterAuth({
    basePath: "/v1/auth",
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    advanced: {
      database: {
        generateId: () => v7(),
      },
    },
    database: drizzleAdapter(db, {
      schema: authSchema,
      provider: "pg",
      usePlural: true,
    }),
    plugins: [
      expo(),
      anonymous({
        // サインイン後に匿名ユーザーは削除され、その行に紐付く messages も連鎖して消えるため、先に付け替える
        onLinkAccount: async ({ anonymousUser, newUser }) => {
          await db
            .update(messages)
            .set({ userId: newUser.user.id })
            .where(eq(messages.userId, anonymousUser.user.id));
        },
      }),
    ],
    socialProviders: {
      // Apple のコールバックは HTTPS のドメインにしか登録できず手元では使えないため、鍵がある環境でだけ有効にする
      apple: async () => ({
        enabled: Boolean(env.APPLE_PRIVATE_KEY),
        clientId: env.APPLE_CLIENT_ID,
        clientSecret: env.APPLE_PRIVATE_KEY
          ? await getAppleClientSecret(env)
          : "",
      }),
      google: {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        // アプリでログアウトしてもブラウザの Google のログインは残るため、前のアカウントで黙ってサインインしないよう毎回選ばせる
        prompt: "select_account",
      },
    },
    user: {
      deleteUser: {
        enabled: true,
        beforeDelete: async (user) => {
          await revokeAppleToken(db, env, user.id);
        },
      },
    },
    session: {
      expiresIn: SESSION_EXPIRES_IN_SECONDS,
      updateAge: SESSION_UPDATE_AGE_SECONDS,
      // プッシュトークンをセッションに外部キーで紐付けるため、Redis に加えて Postgres にも保存する
      storeSessionInDatabase: true,
    },
    secondaryStorage: {
      get: async (key) => await redis.get(key),
      getAndDelete: async (key) => await redis.getdel(key),
      increment: async (key, ttl) => {
        if (!Number.isInteger(ttl) || ttl <= 0) {
          throw new TypeError("Rate limit TTL must be a positive integer");
        }
        const [count] = await redis
          .multi()
          .incr(key)
          .expire(key, ttl, "NX")
          .exec();
        return count;
      },
      set: async (key, value, ttl) =>
        ttl
          ? await redis.set(key, value, { ex: ttl })
          : await redis.set(key, value),
      delete: async (key) => {
        await redis.del(key);
      },
    },
    trustedOrigins: [env.TRUSTED_ORIGIN, APPLE_ORIGIN],
  });

export type AuthClient = ReturnType<typeof createAuth>;
