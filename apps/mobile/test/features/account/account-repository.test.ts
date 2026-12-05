import { expect, it, vi } from "vitest";
import { accountRepository } from "@/features/account/account-repository";
import { archives, timers } from "@/lib/db/schema";

const mocks = vi.hoisted(() => ({ delete: vi.fn(), run: vi.fn() }));
vi.mock("@/lib/db/client", () => ({
  db: {
    transaction: (callback: (tx: unknown) => void) =>
      callback({ delete: mocks.delete }),
  },
}));

it("端末の記録とタイマーを同じトランザクションで消す", () => {
  mocks.delete.mockReturnValue({ run: mocks.run });

  accountRepository.deleteLocalRecords();

  expect(mocks.delete.mock.calls).toEqual([[archives], [timers]]);
  expect(mocks.run).toHaveBeenCalledTimes(2);
});
