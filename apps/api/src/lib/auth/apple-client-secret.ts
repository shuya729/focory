import { importPKCS8, SignJWT } from "jose";

const SECONDS_PER_DAY = 60 * 60 * 24;
// Apple の上限は6か月。上限に収まる日数にする
const CLIENT_SECRET_LIFETIME_SECONDS = SECONDS_PER_DAY * 180;
const CLIENT_SECRET_RENEW_BEFORE_SECONDS = SECONDS_PER_DAY;
const APPLE_AUDIENCE = "https://appleid.apple.com";

type AppleKeyEnv = Pick<
  CloudflareBindings,
  "APPLE_CLIENT_ID" | "APPLE_KEY_ID" | "APPLE_PRIVATE_KEY" | "APPLE_TEAM_ID"
>;

let cachedClientSecret: { expiresAt: number; value: string } | null = null;

/**
 * Sign in with Apple の client secret（鍵で署名した JWT）を返す。
 * 認証の設定はリクエストごとに作られるため、作った JWT を期限の少し前まで使い回す。
 */
export async function getAppleClientSecret(env: AppleKeyEnv) {
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (
    cachedClientSecret &&
    cachedClientSecret.expiresAt - CLIENT_SECRET_RENEW_BEFORE_SECONDS >
      nowSeconds
  ) {
    return cachedClientSecret.value;
  }
  const expiresAt = nowSeconds + CLIENT_SECRET_LIFETIME_SECONDS;
  const value = await new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: env.APPLE_KEY_ID })
    .setIssuer(env.APPLE_TEAM_ID)
    .setSubject(env.APPLE_CLIENT_ID)
    .setAudience(APPLE_AUDIENCE)
    .setIssuedAt(nowSeconds)
    .setExpirationTime(expiresAt)
    .sign(await importPKCS8(env.APPLE_PRIVATE_KEY, "ES256"));
  cachedClientSecret = { expiresAt, value };
  return value;
}
