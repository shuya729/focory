import { describe, expect, it, vi } from "vitest";
import { PushNotificationsService } from "../../../src/features/push-notifications/service";
import type { PushNotificationsServiceDependencies } from "../../../src/features/push-notifications/types";

const NOTIFICATION = { title: "Focory", body: "通知本文" };
const TOKEN = "ExponentPushToken[token-1]";

const createDependencies = ({
  tokens = [TOKEN],
  send = vi.fn().mockResolvedValue([{ status: "ok", id: "ticket-1" }]),
}: {
  tokens?: string[];
  send?: PushNotificationsServiceDependencies["pushSender"]["send"];
} = {}) => {
  const tokenStore = {
    findByUserId: vi.fn().mockResolvedValue(tokens.map((token) => ({ token }))),
    deleteByToken: vi.fn().mockResolvedValue(undefined),
  };
  return { tokenStore, pushSender: { send } };
};

describe("PushNotificationsService", () => {
  it("token がなければ送信しない", async () => {
    const dependencies = createDependencies({ tokens: [] });
    const service = new PushNotificationsService(dependencies);

    await service.sendToUser("user-1", NOTIFICATION);

    expect(dependencies.tokenStore.findByUserId).toHaveBeenCalledWith("user-1");
    expect(dependencies.pushSender.send).not.toHaveBeenCalled();
  });

  it("ユーザーの全 token へ通知をまとめて送る", async () => {
    const otherToken = "ExponentPushToken[token-2]";
    const send = vi.fn().mockResolvedValue([
      { status: "ok", id: "ticket-1" },
      { status: "ok", id: "ticket-2" },
    ]);
    const dependencies = createDependencies({
      tokens: [TOKEN, otherToken],
      send,
    });
    const service = new PushNotificationsService(dependencies);

    await service.sendToUser("user-1", NOTIFICATION);

    expect(send).toHaveBeenCalledWith([
      { to: TOKEN, ...NOTIFICATION },
      { to: otherToken, ...NOTIFICATION },
    ]);
    expect(dependencies.tokenStore.deleteByToken).not.toHaveBeenCalled();
  });

  it("DeviceNotRegistered のチケットに対応する token を削除する", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const dependencies = createDependencies({
      send: vi
        .fn()
        .mockResolvedValue([
          { status: "error", details: { error: "DeviceNotRegistered" } },
        ]),
    });
    const service = new PushNotificationsService(dependencies);

    await service.sendToUser("user-1", NOTIFICATION);

    expect(dependencies.tokenStore.deleteByToken).toHaveBeenCalledWith(TOKEN);
  });

  it("DeviceNotRegistered 以外のエラーは記録のみで token を削除しない", async () => {
    const logError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const dependencies = createDependencies({
      send: vi
        .fn()
        .mockResolvedValue([
          { status: "error", details: { error: "MessageTooBig" } },
        ]),
    });
    const service = new PushNotificationsService(dependencies);

    await service.sendToUser("user-1", NOTIFICATION);

    expect(logError).toHaveBeenCalled();
    expect(dependencies.tokenStore.deleteByToken).not.toHaveBeenCalled();
  });

  it("送信リクエストが失敗しても記録して正常終了する", async () => {
    const logError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const dependencies = createDependencies({
      send: vi.fn().mockRejectedValue(new Error("upstream unavailable")),
    });
    const service = new PushNotificationsService(dependencies);

    await expect(
      service.sendToUser("user-1", NOTIFICATION)
    ).resolves.toBeUndefined();
    expect(logError).toHaveBeenCalled();
  });
});
