import {
  decodeProtectedHeader,
  exportPKCS8,
  exportSPKI,
  generateKeyPair,
  importSPKI,
  jwtVerify,
} from "jose";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";

const NOW = new Date("2026-12-01T00:00:00.000Z");
const SECONDS_PER_DAY = 60 * 60 * 24;
let env: {
  APPLE_CLIENT_ID: string;
  APPLE_KEY_ID: string;
  APPLE_PRIVATE_KEY: string;
  APPLE_TEAM_ID: string;
};
let publicKeyPem: string;

const loadGetAppleClientSecret = async () =>
  (await import("../../../src/lib/auth/apple-client-secret"))
    .getAppleClientSecret;

beforeAll(async () => {
  const { privateKey, publicKey } = await generateKeyPair("ES256", {
    extractable: true,
  });
  publicKeyPem = await exportSPKI(publicKey);
  env = {
    APPLE_CLIENT_ID: "com.focory.app.web",
    APPLE_KEY_ID: "KEY123",
    APPLE_PRIVATE_KEY: await exportPKCS8(privateKey),
    APPLE_TEAM_ID: "TEAM123",
  };
});
beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
});
afterEach(() => {
  vi.useRealTimers();
});

it("鍵で署名し、Apple が求める項目を持つ 180 日有効な JWT を作る", async () => {
  const getAppleClientSecret = await loadGetAppleClientSecret();

  const clientSecret = await getAppleClientSecret(env);

  expect(decodeProtectedHeader(clientSecret)).toEqual({
    alg: "ES256",
    kid: "KEY123",
  });
  const { payload } = await jwtVerify(
    clientSecret,
    await importSPKI(publicKeyPem, "ES256"),
    { currentDate: NOW }
  );
  const nowSeconds = NOW.getTime() / 1000;
  expect(payload).toEqual({
    iss: "TEAM123",
    sub: "com.focory.app.web",
    aud: "https://appleid.apple.com",
    iat: nowSeconds,
    exp: nowSeconds + SECONDS_PER_DAY * 180,
  });
});

it("期限の1日前までは同じ JWT を使い回し、それを過ぎたら作り直す", async () => {
  const getAppleClientSecret = await loadGetAppleClientSecret();
  const first = await getAppleClientSecret(env);

  vi.setSystemTime(NOW.getTime() + SECONDS_PER_DAY * 178 * 1000);
  const reused = await getAppleClientSecret(env);
  vi.setSystemTime(NOW.getTime() + SECONDS_PER_DAY * 179 * 1000);
  const renewed = await getAppleClientSecret(env);

  expect(reused).toBe(first);
  expect(renewed).not.toBe(first);
});
