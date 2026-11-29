import { afterEach, describe, expect, it, vi } from "vitest";
import { ExpoPushClient } from "../../../src/lib/expo-push/client";

const SEND_URL = "https://example.com/push/send";
const MESSAGE = {
  to: "ExponentPushToken[token]",
  title: "Focory",
  body: "通知本文",
};

const stubFetchResponse = (body: unknown, status = 200) => {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    })
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

describe("ExpoPushClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("送信 URL が未設定なら生成時に設定エラーを投げる", () => {
    expect(() => new ExpoPushClient({ sendUrl: "" })).toThrow(
      "Expo push notification is not configured"
    );
  });

  it("複数のメッセージを 1 リクエストで送り、チケットを返す", async () => {
    const tickets = [
      { status: "ok", id: "ticket-1" },
      { status: "error", details: { error: "DeviceNotRegistered" } },
    ];
    const fetchMock = stubFetchResponse({ data: tickets });
    const client = new ExpoPushClient({ sendUrl: SEND_URL });
    const messages = [MESSAGE, { ...MESSAGE, to: "ExponentPushToken[other]" }];

    const result = await client.send(messages);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      SEND_URL,
      expect.objectContaining({ body: JSON.stringify(messages) })
    );
    expect(result).toEqual(tickets);
  });

  it("HTTP エラーなら、トークンを含みうるエラー文を除いて状態とエラーコードだけを渡す", async () => {
    stubFetchResponse(
      {
        errors: [
          {
            code: "PUSH_TOO_MANY_EXPERIENCE_IDS",
            message: `${MESSAGE.to} belongs to another project`,
          },
        ],
      },
      400
    );
    const client = new ExpoPushClient({ sendUrl: SEND_URL });

    const error = await client.send([MESSAGE]).catch((caught) => caught);

    expect(error).toEqual(new Error("Expo push request failed"));
    expect(error.cause).toEqual({
      status: 400,
      codes: ["PUSH_TOO_MANY_EXPERIENCE_IDS"],
    });
  });

  it("チケット数がメッセージ数と一致しなければ送信失敗を投げる", async () => {
    stubFetchResponse({ data: [] });
    const client = new ExpoPushClient({ sendUrl: SEND_URL });

    await expect(client.send([MESSAGE])).rejects.toThrow(
      "Expo push response did not include a ticket for every message"
    );
  });
});
