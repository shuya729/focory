import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfigurationError, TextGenerationError } from "../../../src/errors";
import { LlmClient } from "../../../src/lib/llm/client";

const createJsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });

const stubFetch = (...responses: Response[]) => {
  const fetchMock = vi.fn();

  for (const response of responses) {
    fetchMock.mockResolvedValueOnce(response);
  }

  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

describe("LlmClient", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("prompt を Vertex AI の generateContent API に送り、candidates の text を返す", async () => {
    const fetchMock = stubFetch(
      createJsonResponse({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: "  集中を続けられました。次もこの調子です。  ",
                },
              ],
            },
          },
        ],
      })
    );
    const client = new LlmClient({
      apiKey: "test-key",
      location: "global",
      modelId: "gemini-2.5-flash-lite",
      projectId: "test-project",
    });

    const result = await client.generateText("短い応援文を作ってください");

    expect(result).toBe("集中を続けられました。次もこの調子です。");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const call = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(call[0]).toBe(
      "https://aiplatform.googleapis.com/v1/projects/test-project/locations/global/publishers/google/models/gemini-2.5-flash-lite:generateContent"
    );
    expect(call[1].headers).toEqual({
      "Content-Type": "application/json",
      "x-goog-api-key": "test-key",
    });
    expect(JSON.parse(call[1].body as string)).toEqual({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: "短い応援文を作ってください",
            },
          ],
        },
      ],
    });
  });

  it("Gemini 形式の candidates から text を返す", async () => {
    stubFetch(
      createJsonResponse({
        candidates: [
          {
            content: {
              parts: [{ text: "少しずつ戻れば十分です。" }],
            },
          },
        ],
      })
    );
    const client = new LlmClient({
      apiKey: "test-key",
      location: "global",
      modelId: "gemini-test",
      projectId: "test-project",
    });

    await expect(client.generateText("prompt")).resolves.toBe(
      "少しずつ戻れば十分です。"
    );
  });

  it("設定が不足していれば生成時に設定エラーを投げる", () => {
    expect(
      () =>
        new LlmClient({
          apiKey: "",
          location: "global",
          modelId: "gemini-2.5-flash-lite",
          projectId: "test-project",
        })
    ).toThrow(ConfigurationError);
  });

  it("LLM API がエラーなら生成失敗を返す", async () => {
    stubFetch(
      createJsonResponse(
        {
          error: {
            message: "model unavailable",
          },
        },
        503
      )
    );
    const client = new LlmClient({
      apiKey: "test-key",
      location: "global",
      modelId: "gemini-2.5-flash-lite",
      projectId: "test-project",
    });

    await expect(client.generateText("prompt")).rejects.toBeInstanceOf(
      TextGenerationError
    );
  });
  it.each([
    {
      name: "空のテキスト",
      body: { candidates: [{ content: { parts: [{ text: "  " }] } }] },
    },
    {
      name: "テキストを含まない応答",
      body: { candidates: [{ content: { parts: [] } }] },
    },
    { name: "候補を含まない応答", body: {} },
  ])("$name なら生成失敗を返す", async ({ body }) => {
    stubFetch(createJsonResponse(body));
    const client = new LlmClient({
      apiKey: "test-key",
      location: "global",
      modelId: "gemini-test",
      projectId: "test-project",
    });
    await expect(client.generateText("prompt")).rejects.toBeInstanceOf(
      TextGenerationError
    );
  });

  it("通信障害の原因を保持して生成失敗を返す", async () => {
    const cause = new Error("Network unavailable");
    const fetchMock = stubFetch();
    fetchMock.mockRejectedValue(cause);
    const client = new LlmClient({
      apiKey: "test-key",
      location: "global",
      modelId: "gemini-test",
      projectId: "test-project",
    });
    await expect(client.generateText("prompt")).rejects.toMatchObject({
      message: "Failed to generate text",
      cause,
    });
  });
});
