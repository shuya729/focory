import { Hono } from "hono";
import { beforeEach, describe, expect, it, vi } from "vitest";
import syncRoute from "../../../src/features/sync/route";
import {
  getSyncPullResponseSchema,
  syncCursorCodec,
} from "../../../src/features/sync/schemas";
import { handleError } from "../../../src/middleware/handle-error";

const mocks = vi.hoisted(() => ({
  pushArchives: vi.fn(),
  findArchivesAfterCursor: vi.fn(),
}));
vi.mock("../../../src/features/sync/repository", () => ({
  pushArchives: mocks.pushArchives,
  findArchivesAfterCursor: mocks.findArchivesAfterCursor,
}));

const ARCHIVE_ID = "0190f3a2-7c1e-7000-8000-000000000001";
const NEXT_ARCHIVE_ID = "0190f3a2-7c1e-7000-8000-000000000002";
const archive = {
  id: ARCHIVE_ID,
  timerId: null,
  startAt: "2026-12-01T00:00:00.000Z",
  endAt: "2026-12-01T00:25:00.000Z",
  updatedAt: "2026-12-01T00:25:00.000Z",
};
const cursorAt = (version: number, id: string) =>
  syncCursorCodec.encode({ version, id });
const storedRow = (id: string, version: number) => ({
  id,
  timerId: null,
  startAt: new Date(archive.startAt),
  endAt: new Date(archive.endAt),
  updatedAt: new Date(archive.updatedAt),
  version,
});

let session: {
  session: { id: string };
  user: { id: string; isAnonymous: boolean };
} | null;

const createApp = () => {
  const app = new Hono();
  app.use("*", async (c, next) => {
    c.set(
      "auth" as never,
      {
        api: { getSession: vi.fn(async () => session) },
      } as never
    );
    c.set("db" as never, {} as never);
    await next();
  });
  app.basePath("/v1").route("/sync", syncRoute);
  app.onError(handleError);
  return app;
};

const push = (body: unknown) =>
  createApp().request("/v1/sync/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  vi.resetAllMocks();
  session = {
    session: { id: "session-1" },
    user: { id: "user-1", isAnonymous: false },
  };
});

describe("POST /v1/sync/push", () => {
  it("サインイン済みなら記録をユーザーのものとして保存し、204 を返す", async () => {
    const response = await push({ archives: [archive] });

    expect(response.status).toBe(204);
    expect(mocks.pushArchives).toHaveBeenCalledWith({}, "user-1", [archive]);
  });

  it("未認証なら 401 を返す", async () => {
    session = null;

    const response = await push({ archives: [archive] });

    expect(response.status).toBe(401);
    expect(mocks.pushArchives).not.toHaveBeenCalled();
  });

  it("匿名ユーザーなら 403 を返す", async () => {
    session = {
      session: { id: "session-1" },
      user: { id: "user-1", isAnonymous: true },
    };

    const response = await push({ archives: [archive] });

    expect(response.status).toBe(403);
    expect(mocks.pushArchives).not.toHaveBeenCalled();
  });

  it("開始が終了より後の記録は 400 を返す", async () => {
    const response = await push({
      archives: [{ ...archive, startAt: "2026-12-01T01:00:00.000Z" }],
    });

    expect(response.status).toBe(400);
  });

  it("同じ id の記録を2件含むと 400 を返し、保存しない", async () => {
    const response = await push({
      archives: [
        archive,
        { ...archive, updatedAt: "2026-12-01T00:30:00.000Z" },
      ],
    });

    expect(response.status).toBe(400);
    expect(mocks.pushArchives).not.toHaveBeenCalled();
  });

  it("未来の更新日時でも拒否しない", async () => {
    const response = await push({
      archives: [{ ...archive, updatedAt: "2100-01-01T00:00:00.000Z" }],
    });

    expect(response.status).toBe(204);
  });

  it("501 件以上は 400 を返す", async () => {
    const response = await push({
      archives: Array.from({ length: 501 }, () => ({
        ...archive,
        id: crypto.randomUUID(),
      })),
    });

    expect(response.status).toBe(400);
  });
});

describe("GET /v1/sync/pull", () => {
  it("1件多く取り、続きがあれば最後の行の (番号, ID) をカーソルとして返す", async () => {
    mocks.findArchivesAfterCursor.mockResolvedValue([
      storedRow(ARCHIVE_ID, 3),
      storedRow(NEXT_ARCHIVE_ID, 3),
    ]);

    const response = await createApp().request(
      `/v1/sync/pull?cursor=${cursorAt(2, ARCHIVE_ID)}&limit=1`
    );

    expect(response.status).toBe(200);
    expect(mocks.findArchivesAfterCursor).toHaveBeenCalledWith(
      {},
      "user-1",
      { version: 2, id: ARCHIVE_ID },
      2
    );
    const body = await response.json();
    expect(getSyncPullResponseSchema.safeParse(body).success).toBe(true);
    expect(body).toEqual({
      data: {
        archives: [archive],
      },
      meta: {
        cursor: cursorAt(3, ARCHIVE_ID),
        hasMore: true,
      },
    });
  });

  it("変更がなければ、受け取ったカーソルをそのまま返す", async () => {
    mocks.findArchivesAfterCursor.mockResolvedValue([]);

    const response = await createApp().request(
      `/v1/sync/pull?cursor=${cursorAt(2, ARCHIVE_ID)}`
    );

    await expect(response.json()).resolves.toEqual({
      data: { archives: [] },
      meta: { cursor: cursorAt(2, ARCHIVE_ID), hasMore: false },
    });
  });

  it("初回はカーソルなしで先頭から取得する", async () => {
    mocks.findArchivesAfterCursor.mockResolvedValue([]);

    const response = await createApp().request("/v1/sync/pull");

    expect(mocks.findArchivesAfterCursor).toHaveBeenCalledWith(
      {},
      "user-1",
      undefined,
      501
    );
    await expect(response.json()).resolves.toEqual({
      data: { archives: [] },
      meta: { cursor: null, hasMore: false },
    });
  });

  it.each([
    ["base64url でない", "a+b/"],
    ["JSON でない", "YWJj"],
    [
      "ID が UUID でない",
      Buffer.from(JSON.stringify({ version: 2, id: "abc" })).toString(
        "base64url"
      ),
    ],
    ["旧形式", `2.${ARCHIVE_ID}`],
  ])("不正なカーソル（%s）は 400 を返す", async (_, cursor) => {
    const response = await createApp().request(
      `/v1/sync/pull?cursor=${encodeURIComponent(cursor)}`
    );

    expect(response.status).toBe(400);
  });

  it("匿名ユーザーなら 403 を返す", async () => {
    session = {
      session: { id: "session-1" },
      user: { id: "user-1", isAnonymous: true },
    };

    const response = await createApp().request("/v1/sync/pull");

    expect(response.status).toBe(403);
  });
});
