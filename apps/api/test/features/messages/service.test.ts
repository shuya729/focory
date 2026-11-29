import { describe, expect, it, vi } from "vitest";
import { TextGenerationError } from "../../../src/errors";
import { createMessage } from "../../../src/features/messages/service";
import type { CreateMessageInput } from "../../../src/features/messages/types";
import type { DbClient } from "../../../src/lib/db/client";

const mocks = vi.hoisted(() => ({
  insertMessage: vi.fn(),
  sendPushNotificationToUser: vi.fn(),
}));
vi.mock("../../../src/features/messages/repository", () => ({
  insertMessage: mocks.insertMessage,
}));
vi.mock("../../../src/features/push-notifications/service", () => ({
  sendPushNotificationToUser: mocks.sendPushNotificationToUser,
}));

const db = {} as DbClient;
const pushClient = { send: vi.fn() };
const INPUT: CreateMessageInput = {
  timerId: "018f7c31-0f58-7dc7-a7fb-70f802b6b902",
  type: "stop",
  behavior: "supporter",
  objective: null,
  purpose: null,
  durationSec: 600,
  elapsedSec: 300,
};

const createDependencies = (generatedText: string) => ({
  db,
  pushClient,
  llmClient: { generateText: vi.fn().mockResolvedValue(generatedText) },
});

describe("createMessage", () => {
  it("引用符を除いたメッセージを生成して保存する", async () => {
    const content =
      "よく進みました。この流れをそのまま次の一手につなげましょう。";
    const dependencies = createDependencies(`「${content}」`);
    mocks.insertMessage.mockResolvedValue({ content, type: "finish" });

    const result = await createMessage(dependencies, "user-1", {
      ...INPUT,
      type: "finish",
      objective: "開発を進める",
      purpose: "デモ準備",
    });

    const prompt = dependencies.llmClient.generateText.mock.calls[0]?.[0];
    expect(prompt).toContain("# 役割");
    expect(prompt).toContain("# キャラクター");
    expect(prompt).toContain("objective: 開発を進める");
    expect(prompt).toContain("purpose: デモ準備");
    expect(mocks.insertMessage).toHaveBeenCalledWith(db, {
      ...INPUT,
      type: "finish",
      objective: "開発を進める",
      purpose: "デモ準備",
      userId: "user-1",
      content,
    });
    expect(result).toEqual({ content, type: "finish" });
  });

  it("stop メッセージなら保存後に push 通知を送る", async () => {
    const content = "少し区切れました。次は5分だけでも戻ってみましょう。";
    mocks.insertMessage.mockResolvedValue({ content });

    await createMessage(createDependencies(content), "user-1", INPUT);

    expect(mocks.sendPushNotificationToUser).toHaveBeenCalledWith(
      { db, pushClient },
      "user-1",
      { title: "Focory", body: content }
    );
  });

  it.each([
    "start",
    "restart",
    "finish",
  ] as const)("%s では通知を送らない", async (type) => {
    mocks.insertMessage.mockResolvedValue({ content: "生成したメッセージ" });

    await createMessage(createDependencies("生成したメッセージ"), "user-1", {
      ...INPUT,
      type,
    });

    expect(mocks.sendPushNotificationToUser).not.toHaveBeenCalled();
  });

  it("空の生成結果なら保存も通知もしない", async () => {
    await expect(
      createMessage(createDependencies("「 」"), "user-1", INPUT)
    ).rejects.toBeInstanceOf(TextGenerationError);
    expect(mocks.insertMessage).not.toHaveBeenCalled();
    expect(mocks.sendPushNotificationToUser).not.toHaveBeenCalled();
  });

  it("保存に失敗したら通知を送らない", async () => {
    const cause = new Error("Database unavailable");
    mocks.insertMessage.mockRejectedValue(cause);

    await expect(
      createMessage(createDependencies("生成したメッセージ"), "user-1", INPUT)
    ).rejects.toBe(cause);
    expect(mocks.sendPushNotificationToUser).not.toHaveBeenCalled();
  });

  it("通知の失敗は保存後でも呼び出し元へ伝播させる", async () => {
    const cause = new Error("Expo push notification is not configured");
    mocks.insertMessage.mockResolvedValue({ content: "生成したメッセージ" });
    mocks.sendPushNotificationToUser.mockRejectedValue(cause);

    await expect(
      createMessage(createDependencies("生成したメッセージ"), "user-1", INPUT)
    ).rejects.toBe(cause);
    expect(mocks.insertMessage).toHaveBeenCalledTimes(1);
  });
});
