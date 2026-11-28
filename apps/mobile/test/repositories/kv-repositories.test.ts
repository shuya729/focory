import { beforeEach, expect, it, vi } from "vitest";
import { TIMER_MESSAGE_KEY } from "@/lib/kv/keys";
import { timerMessageRepository } from "@/repositories/timer-message-repository";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
  remove: vi.fn(),
}));
vi.mock("@/lib/kv/client", () => ({
  getKVItem: mocks.get,
  setKVItem: mocks.set,
  removeKVItem: mocks.remove,
}));
beforeEach(() => vi.resetAllMocks());
it("メッセージの読み書きは同じキーを使い、クリアは削除を使う", () => {
  mocks.get.mockReturnValue("保存メッセージ");
  expect(timerMessageRepository.read()).toBe("保存メッセージ");
  timerMessageRepository.save("新値");
  timerMessageRepository.clear();
  expect(mocks.get).toHaveBeenCalledWith(TIMER_MESSAGE_KEY);
  expect(mocks.set).toHaveBeenCalledWith(TIMER_MESSAGE_KEY, "新値");
  expect(mocks.remove).toHaveBeenCalledWith(TIMER_MESSAGE_KEY);
});
