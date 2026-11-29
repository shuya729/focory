import { beforeEach, describe, expect, it, vi } from "vitest";
import { sendPushNotificationToUser } from "../../../src/features/push-notifications/service";
import type { DbClient } from "../../../src/lib/db/client";

const mocks = vi.hoisted(() => ({
  findPushTokensByUserId: vi.fn(),
  deletePushToken: vi.fn(),
}));
vi.mock("../../../src/features/push-tokens/repository", () => ({
  findPushTokensByUserId: mocks.findPushTokensByUserId,
  deletePushToken: mocks.deletePushToken,
}));

const NOTIFICATION = { title: "Focory", body: "通知本文" };
const TOKEN = "ExponentPushToken[token-1]";
const db = {} as DbClient;

const givenTokens = (tokens: string[]) => {
  mocks.findPushTokensByUserId.mockResolvedValue(
    tokens.map((token) => ({ token }))
  );
};

describe("sendPushNotificationToUser", () => {
  beforeEach(() => {
    givenTokens([TOKEN]);
  });

  it("token がなければ送信しない", async () => {
    givenTokens([]);
    const send = vi.fn();

    await sendPushNotificationToUser(
      { db, pushClient: { send } },
      "user-1",
      NOTIFICATION
    );

    expect(mocks.findPushTokensByUserId).toHaveBeenCalledWith(db, "user-1");
    expect(send).not.toHaveBeenCalled();
  });

  it("ユーザーの全 token へ通知をまとめて送る", async () => {
    const otherToken = "ExponentPushToken[token-2]";
    givenTokens([TOKEN, otherToken]);
    const send = vi.fn().mockResolvedValue([
      { status: "ok", id: "ticket-1" },
      { status: "ok", id: "ticket-2" },
    ]);

    await sendPushNotificationToUser(
      { db, pushClient: { send } },
      "user-1",
      NOTIFICATION
    );

    expect(send).toHaveBeenCalledWith([
      { to: TOKEN, ...NOTIFICATION },
      { to: otherToken, ...NOTIFICATION },
    ]);
    expect(mocks.deletePushToken).not.toHaveBeenCalled();
  });

  it("DeviceNotRegistered のチケットに対応する token を削除する", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const send = vi
      .fn()
      .mockResolvedValue([
        { status: "error", details: { error: "DeviceNotRegistered" } },
      ]);

    await sendPushNotificationToUser(
      { db, pushClient: { send } },
      "user-1",
      NOTIFICATION
    );

    expect(mocks.deletePushToken).toHaveBeenCalledWith(db, TOKEN);
  });

  it("DeviceNotRegistered 以外のエラーは記録のみで token を削除しない", async () => {
    const logError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const send = vi.fn().mockResolvedValue([
      {
        status: "error",
        message: `"${TOKEN}" is too big`,
        details: { error: "MessageTooBig" },
      },
    ]);

    await sendPushNotificationToUser(
      { db, pushClient: { send } },
      "user-1",
      NOTIFICATION
    );

    expect(logError).toHaveBeenCalled();
    expect(JSON.stringify(logError.mock.calls)).not.toContain(TOKEN);
    expect(mocks.deletePushToken).not.toHaveBeenCalled();
  });

  it("送信リクエストが失敗しても記録して正常終了する", async () => {
    const logError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const send = vi.fn().mockRejectedValue(new Error("upstream unavailable"));

    await expect(
      sendPushNotificationToUser(
        { db, pushClient: { send } },
        "user-1",
        NOTIFICATION
      )
    ).resolves.toBeUndefined();
    expect(logError).toHaveBeenCalled();
  });

  it.each([
    [
      "token の取得",
      () =>
        mocks.findPushTokensByUserId.mockRejectedValue(
          new Error(`params: ${TOKEN}`)
        ),
    ],
    [
      "無効な token の削除",
      () =>
        mocks.deletePushToken.mockRejectedValue(new Error(`params: ${TOKEN}`)),
    ],
  ])("%sに失敗しても、トークンを含むエラーの詳細は記録せずに正常終了する", async (_, arrangeFailure) => {
    const logError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    arrangeFailure();
    const send = vi
      .fn()
      .mockResolvedValue([
        { status: "error", details: { error: "DeviceNotRegistered" } },
      ]);

    await expect(
      sendPushNotificationToUser(
        { db, pushClient: { send } },
        "user-1",
        NOTIFICATION
      )
    ).resolves.toBeUndefined();
    expect(logError).toHaveBeenCalledWith("Push notification delivery failed");
    expect(JSON.stringify(logError.mock.calls)).not.toContain(TOKEN);
  });
});
