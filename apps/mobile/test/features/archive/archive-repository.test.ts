import { beforeEach, expect, it, vi } from "vitest";
import { archiveRepository } from "@/features/archive/archive-repository";
import { archives } from "@/lib/db/schema";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  from: vi.fn(),
  where: vi.fn(),
}));
vi.mock("@/lib/db/client", () => ({ db: { select: mocks.select } }));
vi.mock("drizzle-orm", async (importOriginal) => ({
  ...(await importOriginal<typeof import("drizzle-orm")>()),
  and: (...conditions: unknown[]) => ({ and: conditions }),
  gte: (column: unknown, value: unknown) => ({ gte: [column, value] }),
  lt: (column: unknown, value: unknown) => ({ lt: [column, value] }),
}));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.select.mockReturnValue({ from: mocks.from });
  mocks.from.mockReturnValue({ where: mocks.where });
});
it("期間に重なる記録の開始・終了日時を取得するクエリを、実行せずに返す", () => {
  const query = { name: "archives-query" };
  mocks.where.mockReturnValue(query);
  const start = new Date(2026, 9, 1);
  const end = new Date(2026, 10, 1);
  expect(archiveRepository.selectRecordsInRange(start, end)).toBe(query);
  expect(mocks.select).toHaveBeenCalledWith({
    startAt: archives.startAt,
    endAt: archives.endAt,
  });
  expect(mocks.from).toHaveBeenCalledWith(archives);
  expect(mocks.where).toHaveBeenCalledWith({
    and: [{ gte: [archives.endAt, start] }, { lt: [archives.startAt, end] }],
  });
});
