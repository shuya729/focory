import Storage from "expo-sqlite/kv-store";
import { beforeEach, expect, it, vi } from "vitest";
import { syncArchives } from "@/features/sync/sync-archives";
import { createDeferred } from "../../deferred";

const mocks = vi.hoisted(() => ({
  ensureSession: vi.fn(),
  post: vi.fn(),
  get: vi.fn(),
  selectUnsyncedArchives: vi.fn(),
  markArchivesSynced: vi.fn(),
  upsertPulledArchives: vi.fn(),
}));
vi.mock("@/lib/auth/ensure-session", () => ({
  ensureSession: mocks.ensureSession,
}));
vi.mock("@/lib/api/client", () => ({
  fetchClient: { POST: mocks.post, GET: mocks.get },
}));
vi.mock("@/features/sync/sync-repository", () => ({
  syncRepository: {
    selectUnsyncedArchives: mocks.selectUnsyncedArchives,
    markArchivesSynced: mocks.markArchivesSynced,
    upsertPulledArchives: mocks.upsertPulledArchives,
  },
}));

const CURSOR_KEY = "focory:sync-cursor:user-1";
const localArchive = {
  id: "archive-1",
  timerId: "timer-1",
  startAt: new Date("2026-12-01T00:00:00.000Z"),
  endAt: new Date("2026-12-01T00:25:00.000Z"),
  updatedAt: new Date("2026-12-01T00:25:00.000Z"),
};
const pulledArchive = {
  id: "archive-2",
  timerId: null,
  startAt: "2026-12-02T00:00:00.000Z",
  endAt: "2026-12-02T00:25:00.000Z",
  updatedAt: "2026-12-02T00:25:00.000Z",
};
const pullPage = (cursor: string, hasMore: boolean) => ({
  data: {
    data: { archives: [pulledArchive] },
    meta: { cursor, hasMore },
  },
});

beforeEach(() => {
  vi.resetAllMocks();
  mocks.ensureSession.mockResolvedValue({ id: "user-1", isAnonymous: false });
  mocks.selectUnsyncedArchives.mockReturnValue([]);
  mocks.post.mockResolvedValue({ data: undefined });
  mocks.get.mockResolvedValue({
    data: {
      data: { archives: [] },
      meta: { cursor: null, hasMore: false },
    },
  });
});

it.each([
  ["認証できていない", null],
  ["匿名ユーザー", { id: "user-1", isAnonymous: true }],
])("%s ときは通信せずに終える", async (_, user) => {
  mocks.ensureSession.mockResolvedValue(user);

  await syncArchives();

  expect(mocks.post).not.toHaveBeenCalled();
  expect(mocks.get).not.toHaveBeenCalled();
});

it("未送信がなくなるまで 500 件ずつ送り、送った行に印を付ける", async () => {
  const secondBatch = [{ ...localArchive, id: "archive-3" }];
  mocks.selectUnsyncedArchives
    .mockReturnValueOnce([localArchive])
    .mockReturnValueOnce(secondBatch)
    .mockReturnValueOnce([]);

  await syncArchives();

  expect(mocks.selectUnsyncedArchives).toHaveBeenCalledWith(500);
  expect(mocks.post).toHaveBeenCalledTimes(2);
  expect(mocks.post).toHaveBeenNthCalledWith(1, "/v1/sync/push", {
    body: {
      archives: [
        {
          id: "archive-1",
          timerId: "timer-1",
          startAt: "2026-12-01T00:00:00.000Z",
          endAt: "2026-12-01T00:25:00.000Z",
          updatedAt: "2026-12-01T00:25:00.000Z",
        },
      ],
    },
  });
  expect(mocks.markArchivesSynced.mock.calls).toEqual([
    [[localArchive]],
    [secondBatch],
  ]);
});

it("push に失敗したら印を付けず、pull もしない", async () => {
  mocks.selectUnsyncedArchives.mockReturnValue([localArchive]);
  mocks.post.mockResolvedValue({ error: { message: "error" } });

  await syncArchives();

  expect(mocks.markArchivesSynced).not.toHaveBeenCalled();
  expect(mocks.get).not.toHaveBeenCalled();
});

it("通信できなくても例外を投げない", async () => {
  mocks.selectUnsyncedArchives.mockReturnValue([localArchive]);
  mocks.post.mockRejectedValue(new TypeError("Network request failed"));

  await expect(syncArchives()).resolves.toBeUndefined();
  expect(mocks.markArchivesSynced).not.toHaveBeenCalled();
});

it("続きがなくなるまで、保存したカーソルを付けて pull する", async () => {
  Storage.setItemSync(CURSOR_KEY, "1.saved");
  mocks.get
    .mockResolvedValueOnce(pullPage("2.first", true))
    .mockResolvedValueOnce(pullPage("3.second", false));

  await syncArchives();

  expect(mocks.get.mock.calls).toEqual([
    ["/v1/sync/pull", { params: { query: { cursor: "1.saved" } } }],
    ["/v1/sync/pull", { params: { query: { cursor: "2.first" } } }],
  ]);
  expect(mocks.upsertPulledArchives).toHaveBeenCalledTimes(2);
  expect(mocks.upsertPulledArchives).toHaveBeenCalledWith([pulledArchive]);
  expect(Storage.getItemSync(CURSOR_KEY)).toBe("3.second");
});

it("初回はカーソルなしで pull する", async () => {
  await syncArchives();

  expect(mocks.get).toHaveBeenCalledWith("/v1/sync/pull", {
    params: { query: { cursor: undefined } },
  });
  expect(Storage.getItemSync(CURSOR_KEY)).toBeNull();
});

it("pull に失敗したらカーソルを進めない", async () => {
  Storage.setItemSync(CURSOR_KEY, "1.saved");
  mocks.get.mockResolvedValue({ error: { message: "error" } });

  await syncArchives();

  expect(mocks.upsertPulledArchives).not.toHaveBeenCalled();
  expect(Storage.getItemSync(CURSOR_KEY)).toBe("1.saved");
});

it("実行中に呼ばれたら、実行中の同期を待って新しく始めない", async () => {
  const session = createDeferred<{ id: string; isAnonymous: boolean }>();
  mocks.ensureSession.mockReturnValue(session.promise);

  const first = syncArchives();
  const second = syncArchives();
  session.resolve({ id: "user-1", isAnonymous: false });
  await Promise.all([first, second]);

  expect(mocks.ensureSession).toHaveBeenCalledTimes(1);
  expect(mocks.get).toHaveBeenCalledTimes(1);

  await syncArchives();

  expect(mocks.ensureSession).toHaveBeenCalledTimes(2);
});
