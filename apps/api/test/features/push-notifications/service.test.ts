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
    const send = vi
      .fn()
      .mockResolvedValue([
        { status: "error", details: { error: "MessageTooBig" } },
      ]);

    await sendPushNotificationToUser(
      { db, pushClient: { send } },
      "user-1",
      NOTIFICATION
    );

    expect(logError).toHaveBeenCalled();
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

  it("Expo のエラー文はトークンを含むため記録しない", async () => {
    const logError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const send = vi.fn().mockResolvedValue([
      {
        status: "error",
        message: `"${TOKEN}" is not a registered push notification recipient`,
        details: { error: "MessageTooBig" },
      },
    ]);

    await sendPushNotificationToUser(
      { db, pushClient: { send } },
      "user-1",
      NOTIFICATION
    );

    expect(JSON.stringify(logError.mock.calls)).not.toContain(TOKEN);
    expect(logError).toHaveBeenCalledWith(
      "Expo push notification failed",
      expect.objectContaining({ errorCode: "MessageTooBig" })
    );
  });

  it.each([
    {
      operation: "token の取得",
      message: "Failed to load push tokens",
      arrangeFailure: (error: Error) =>
        mocks.findPushTokensByUserId.mockRejectedValue(error),
    },
    {
      operation: "無効な token の削除",
      message: "Failed to delete unregistered push token",
      arrangeFailure: (error: Error) =>
        mocks.deletePushToken.mockRejectedValue(error),
    },
  ])("$operationに失敗したら、DB エラーの本文は記録せずエラーコードだけを記録して正常終了する", async ({
    message,
    arrangeFailure,
  }) => {
    const logError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    // drizzle のクエリエラーは本文に SQL の引数を含む
    arrangeFailure(
      new Error(`Failed query: delete ...\nparams: ${TOKEN}`, {
        cause: Object.assign(new Error("connection lost"), { code: "08006" }),
      })
    );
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
    expect(logError).toHaveBeenCalledWith(message, { code: "08006" });
    expect(JSON.stringify(logError.mock.calls)).not.toContain(TOKEN);
  });
});
