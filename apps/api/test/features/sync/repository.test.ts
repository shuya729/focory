import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it, type Mock, vi } from "vitest";
import {
  findArchivesAfterCursor,
  pushArchives,
} from "../../../src/features/sync/repository";
import type { DbClient } from "../../../src/lib/db/client";
import { archives, syncStates } from "../../../src/lib/db/schema";

const USER_ID = "018f7c31-0f58-7dc7-a7fb-70f802b6b900";
const ARCHIVE_ID = "018f7c31-0f58-7dc7-a7fb-70f802b6b901";
const TIMER_ID = "018f7c31-0f58-7dc7-a7fb-70f802b6b902";

const dialect = new PgDialect();

const firstArgumentOf = (mock: Mock) => {
  const [call] = mock.mock.calls;
  if (!call) {
    throw new Error("Expected the mock to have been called");
  }
  return call[0];
};

const createPushTransaction = (version: number) => {
  const syncStatesConflict = vi.fn().mockReturnValue({
    returning: vi.fn().mockResolvedValue([{ version }]),
  });
  const archivesConflict = vi.fn().mockResolvedValue(undefined);
  const syncStatesValues = vi
    .fn()
    .mockReturnValue({ onConflictDoUpdate: syncStatesConflict });
  const archivesValues = vi
    .fn()
    .mockReturnValue({ onConflictDoUpdate: archivesConflict });
  const insert = vi.fn((table: unknown) => ({
    values: table === syncStates ? syncStatesValues : archivesValues,
  }));
  const db = {
    transaction: vi.fn((run: (tx: unknown) => Promise<void>) =>
      run({ insert })
    ),
  } as unknown as DbClient;
  return {
    db,
    insert,
    syncStatesValues,
    syncStatesConflict,
    archivesValues,
    archivesConflict,
  };
};

describe("pushArchives", () => {
  it("ユーザーの番号を進め、その番号で記録を upsert する", async () => {
    const pushTransaction = createPushTransaction(7);

    await pushArchives(pushTransaction.db, USER_ID, [
      {
        id: ARCHIVE_ID,
        timerId: TIMER_ID,
        startAt: "2026-01-01T00:00:00.000Z",
        endAt: "2026-01-01T00:25:00.000Z",
        updatedAt: "2026-01-01T00:30:00.000Z",
      },
    ]);

    expect(pushTransaction.insert.mock.calls.map(([table]) => table)).toEqual([
      syncStates,
      archives,
    ]);
    expect(pushTransaction.syncStatesValues).toHaveBeenCalledWith({
      userId: USER_ID,
      version: 1,
    });
    expect(pushTransaction.archivesValues).toHaveBeenCalledWith([
      {
        id: ARCHIVE_ID,
        userId: USER_ID,
        timerId: TIMER_ID,
        startAt: new Date("2026-01-01T00:00:00.000Z"),
        endAt: new Date("2026-01-01T00:25:00.000Z"),
        clientUpdatedAt: new Date("2026-01-01T00:30:00.000Z"),
        version: 7,
      },
    ]);
  });

  it("既にある番号は 1 つ進める", async () => {
    const pushTransaction = createPushTransaction(1);

    await pushArchives(pushTransaction.db, USER_ID, [
      {
        id: ARCHIVE_ID,
        timerId: null,
        startAt: "2026-01-01T00:00:00.000Z",
        endAt: "2026-01-01T00:25:00.000Z",
        updatedAt: "2026-01-01T00:30:00.000Z",
      },
    ]);

    const { target, set } = firstArgumentOf(pushTransaction.syncStatesConflict);
    expect(target).toBe(syncStates.userId);
    expect(dialect.sqlToQuery(set.version as SQL).sql).toBe(
      '"sync_states"."version" + 1'
    );
  });

  it("同じユーザーの、より新しい更新日時の記録だけで既存の行を上書きする", async () => {
    const pushTransaction = createPushTransaction(1);

    await pushArchives(pushTransaction.db, USER_ID, [
      {
        id: ARCHIVE_ID,
        timerId: null,
        startAt: "2026-01-01T00:00:00.000Z",
        endAt: "2026-01-01T00:25:00.000Z",
        updatedAt: "2026-01-01T00:30:00.000Z",
      },
    ]);

    const { target, setWhere } = firstArgumentOf(
      pushTransaction.archivesConflict
    );
    expect(target).toBe(archives.id);
    expect(dialect.sqlToQuery(setWhere).sql).toBe(
      '"archives"."user_id" = excluded.user_id and "archives"."client_updated_at" < excluded.client_updated_at'
    );
  });
});

const createSelectChain = (rows: unknown[]) => {
  const limit = vi.fn().mockResolvedValue(rows);
  const orderBy = vi.fn().mockReturnValue({ limit });
  const where = vi.fn().mockReturnValue({ orderBy });
  const from = vi.fn().mockReturnValue({ where });
  const select = vi.fn().mockReturnValue({ from });
  return {
    db: { select } as unknown as DbClient,
    from,
    where,
    orderBy,
    limit,
  };
};

describe("findArchivesAfterCursor", () => {
  it("cursor がなければ、ユーザーの記録を番号と id の順に limit 件取得する", async () => {
    const rows = [{ id: ARCHIVE_ID, version: 1 }];
    const selectChain = createSelectChain(rows);

    const result = await findArchivesAfterCursor(
      selectChain.db,
      USER_ID,
      undefined,
      10
    );

    expect(result).toBe(rows);
    expect(selectChain.from).toHaveBeenCalledWith(archives);
    const condition = dialect.sqlToQuery(firstArgumentOf(selectChain.where));
    expect(condition.sql).toBe('"archives"."user_id" = $1');
    expect(condition.params).toEqual([USER_ID]);
    expect(
      selectChain.orderBy.mock.calls
        .at(0)
        ?.map((order: SQL) => dialect.sqlToQuery(order).sql)
    ).toEqual(['"archives"."version" asc', '"archives"."id" asc']);
    expect(selectChain.limit).toHaveBeenCalledWith(10);
  });

  it("cursor があれば、その (番号, id) より後の記録だけに絞る", async () => {
    const selectChain = createSelectChain([]);

    await findArchivesAfterCursor(
      selectChain.db,
      USER_ID,
      { version: 3, id: ARCHIVE_ID },
      10
    );

    const condition = dialect.sqlToQuery(firstArgumentOf(selectChain.where));
    expect(condition.sql).toBe(
      '("archives"."user_id" = $1 and ("archives"."version", "archives"."id") > ($2, $3::uuid))'
    );
    expect(condition.params).toEqual([USER_ID, 3, ARCHIVE_ID]);
  });
});
