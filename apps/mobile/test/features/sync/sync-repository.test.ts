import { SQL } from "drizzle-orm";
import { beforeEach, expect, it, vi } from "vitest";
import { syncRepository } from "@/features/sync/sync-repository";
import { archives } from "@/lib/db/schema";

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  values: vi.fn(),
  onConflictDoUpdate: vi.fn(),
  txUpdate: vi.fn(),
  set: vi.fn(),
  where: vi.fn(),
  run: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock("@/lib/db/client", () => ({
  db: { insert: mocks.insert, transaction: mocks.transaction },
}));

const UPDATED_AT = "2026-12-02T00:25:00.000Z";

beforeEach(() => {
  vi.resetAllMocks();
  const query = {
    values: mocks.values,
    onConflictDoUpdate: mocks.onConflictDoUpdate,
    set: mocks.set,
    where: mocks.where,
    run: mocks.run,
  };
  for (const method of [
    mocks.insert,
    mocks.values,
    mocks.onConflictDoUpdate,
    mocks.txUpdate,
    mocks.set,
    mocks.where,
  ]) {
    method.mockReturnValue(query);
  }
  mocks.transaction.mockImplementation(
    (callback: (tx: { update: typeof mocks.txUpdate }) => unknown) =>
      callback({ update: mocks.txUpdate })
  );
});

it("送った行に、送った時点の更新日時を印として付け、更新日時は書き換えない", () => {
  const sentAt = new Date(UPDATED_AT);

  syncRepository.markArchivesSynced([
    { id: "archive-1", updatedAt: sentAt },
    { id: "archive-2", updatedAt: sentAt },
  ]);

  expect(mocks.transaction).toHaveBeenCalledTimes(1);
  expect(mocks.txUpdate).toHaveBeenCalledWith(archives);
  expect(mocks.run).toHaveBeenCalledTimes(2);
  const [{ syncedUpdatedAt, updatedAt }] = mocks.set.mock.calls[0] ?? [];
  expect(syncedUpdatedAt).toBe(sentAt);
  expect(updatedAt).toBeInstanceOf(SQL);
});

it("取り込んだ行は、更新日時を送信済みの印として保存する", () => {
  syncRepository.upsertPulledArchives([
    {
      id: "archive-2",
      timerId: null,
      startAt: "2026-12-02T00:00:00.000Z",
      endAt: UPDATED_AT,
      updatedAt: UPDATED_AT,
    },
  ]);

  expect(mocks.insert).toHaveBeenCalledWith(archives);
  expect(mocks.values).toHaveBeenCalledWith([
    {
      id: "archive-2",
      timerId: null,
      startAt: new Date("2026-12-02T00:00:00.000Z"),
      endAt: new Date(UPDATED_AT),
      updatedAt: new Date(UPDATED_AT),
      syncedUpdatedAt: new Date(UPDATED_AT),
    },
  ]);
  expect(mocks.onConflictDoUpdate).toHaveBeenCalledWith(
    expect.objectContaining({
      target: archives.id,
      setWhere: expect.any(SQL),
    })
  );
  expect(mocks.run).toHaveBeenCalledTimes(1);
});

it("取り込む行がなければ書き込まない", () => {
  syncRepository.upsertPulledArchives([]);

  expect(mocks.insert).not.toHaveBeenCalled();
});
