import { describe, expect, it } from "vitest";
import {
  getSyncPullQuerySchema,
  postSyncPushJsonSchema,
  SYNC_PULL_MAX_LIMIT,
  SYNC_PUSH_MAX_ARCHIVES,
  syncArchiveSchema,
  syncCursorCodec,
} from "../../../src/features/sync/schemas";

const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;
const ARCHIVE_ID = "018f7c31-0f58-7dc7-a7fb-70f802b6b901";
const TIMER_ID = "018f7c31-0f58-7dc7-a7fb-70f802b6b902";

const validArchive = {
  id: ARCHIVE_ID,
  timerId: TIMER_ID,
  startAt: "2026-01-01T00:00:00.000Z",
  endAt: "2026-01-01T00:25:00.000Z",
  updatedAt: "2026-01-01T00:25:00.000Z",
};

const encodeBase64url = (text: string) =>
  Buffer.from(text).toString("base64url");

describe("syncCursorCodec", () => {
  it("encode したカーソルを decode すると元の値に戻る", () => {
    const cursor = { version: 42, id: ARCHIVE_ID };

    const encoded = syncCursorCodec.encode(cursor);

    expect(encoded).toMatch(BASE64URL_PATTERN);
    expect(syncCursorCodec.decode(encoded)).toEqual(cursor);
  });

  it.each([
    ["base64url でない", "not base64url!"],
    ["JSON でない", encodeBase64url("not json")],
    ["id が UUID でない", encodeBase64url('{"version":1,"id":"abc"}')],
    ["version が負", encodeBase64url(`{"version":-1,"id":"${ARCHIVE_ID}"}`)],
    ["version が小数", encodeBase64url(`{"version":1.5,"id":"${ARCHIVE_ID}"}`)],
    [
      "version が安全な整数を超える",
      encodeBase64url(`{"version":9007199254740993,"id":"${ARCHIVE_ID}"}`),
    ],
  ])("%s カーソルを拒否する", (_, cursor) => {
    const result = syncCursorCodec.safeDecode(cursor);

    expect(result.success).toBe(false);
  });
});

describe("syncArchiveSchema", () => {
  it("timerId が null の記録を受け入れる", () => {
    const result = syncArchiveSchema.safeParse({
      ...validArchive,
      timerId: null,
    });

    expect(result.success).toBe(true);
  });

  it("startAt と endAt が同じ記録を受け入れる", () => {
    const result = syncArchiveSchema.safeParse({
      ...validArchive,
      endAt: validArchive.startAt,
    });

    expect(result.success).toBe(true);
  });

  it("startAt が endAt より後の記録を endAt のエラーとして拒否する", () => {
    const result = syncArchiveSchema.safeParse({
      ...validArchive,
      startAt: "2026-01-01T01:00:00.000Z",
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["endAt"]);
  });

  it("ISO 形式でない日時を拒否する", () => {
    const result = syncArchiveSchema.safeParse({
      ...validArchive,
      updatedAt: "2026/01/01 00:00:00",
    });

    expect(result.success).toBe(false);
  });
});

describe("postSyncPushJsonSchema", () => {
  it("上限ちょうどの件数を受け入れる", () => {
    const archives = Array.from({ length: SYNC_PUSH_MAX_ARCHIVES }, () => ({
      ...validArchive,
      id: crypto.randomUUID(),
    }));

    const result = postSyncPushJsonSchema.safeParse({ archives });

    expect(result.success).toBe(true);
  });

  it("空の配列を拒否する", () => {
    const result = postSyncPushJsonSchema.safeParse({ archives: [] });

    expect(result.success).toBe(false);
  });

  it("上限を超える件数を拒否する", () => {
    const archives = Array.from({ length: SYNC_PUSH_MAX_ARCHIVES + 1 }, () => ({
      ...validArchive,
      id: crypto.randomUUID(),
    }));

    const result = postSyncPushJsonSchema.safeParse({ archives });

    expect(result.success).toBe(false);
  });

  it("同じ id を含む配列を拒否する", () => {
    const result = postSyncPushJsonSchema.safeParse({
      archives: [validArchive, { ...validArchive, timerId: null }],
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(
      "archives must not contain duplicate ids"
    );
  });
});

describe("getSyncPullQuerySchema", () => {
  it("cursor と limit を省略すると、cursor なし・limit は上限になる", () => {
    const result = getSyncPullQuerySchema.parse({});

    expect(result).toEqual({ cursor: undefined, limit: SYNC_PULL_MAX_LIMIT });
  });

  it("cursor を decode し、文字列の limit を数値にする", () => {
    const cursor = { version: 3, id: ARCHIVE_ID };

    const result = getSyncPullQuerySchema.parse({
      cursor: syncCursorCodec.encode(cursor),
      limit: "10",
    });

    expect(result).toEqual({ cursor, limit: 10 });
  });

  it.each([
    ["0 の", "0"],
    ["上限を超える", String(SYNC_PULL_MAX_LIMIT + 1)],
    ["小数の", "1.5"],
    ["数値でない", "abc"],
  ])("limit が %s場合は拒否する", (_, limit) => {
    const result = getSyncPullQuerySchema.safeParse({ limit });

    expect(result.success).toBe(false);
  });
});
