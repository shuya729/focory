import { beforeEach, expect, it, vi } from "vitest";
import { archives } from "@/lib/db/schema";
import { archiveRepository } from "@/repositories/archive-repository";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  from: vi.fn(),
  orderBy: vi.fn(),
}));
vi.mock("@/lib/db/client", () => ({ db: { select: mocks.select } }));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.select.mockReturnValue({ from: mocks.from });
  mocks.from.mockReturnValue({ orderBy: mocks.orderBy });
});
it("記録の開始・終了日時を新しい順に取得するクエリを、実行せずに返す", () => {
  // all() などの実行メソッドを持たないため、呼ばれていれば例外になる
  const query = { name: "archives-query" };
  mocks.orderBy.mockReturnValue(query);
  expect(archiveRepository.selectRecords()).toBe(query);
  expect(mocks.select).toHaveBeenCalledWith({
    startAt: archives.startAt,
    endAt: archives.endAt,
  });
  expect(mocks.from).toHaveBeenCalledWith(archives);
});
