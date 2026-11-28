import { beforeEach, expect, it, vi } from "vitest";
import { TIMER_MESSAGE_KEY } from "@/lib/kv/keys";
import { createDeferred } from "../../../deferred";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
  remove: vi.fn(),
  post: vi.fn(),
  toast: vi.fn(),
}));
vi.mock("@/lib/kv/client", () => ({
  getKVItem: mocks.get,
  setKVItem: mocks.set,
  removeKVItem: mocks.remove,
}));
vi.mock("@/lib/api/client", () => ({ fetchClient: { POST: mocks.post } }));
vi.mock("@/features/settings/stores/settings-store", () => ({
  useSettingsStore: {
    getState: () => ({ behavior: "rival", objective: " 開発 ", purpose: " " }),
  },
}));
vi.mock("@/lib/toast", () => ({ showErrorToast: mocks.toast }));

const input = {
  timerId: "timer",
  type: "start" as const,
  durationSeconds: 600,
  elapsedSeconds: 0,
};
const success = (content: string) => ({
  data: { data: { message: { content } } },
});
const importStore = async () =>
  (await import("@/features/timer/stores/timer-message-store"))
    .useTimerMessageStore;

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  mocks.get.mockReturnValue(null);
});

it("前回のメッセージを読み込んで表示する", async () => {
  mocks.get.mockReturnValue("前回のメッセージ");
  const store = await importStore();
  expect(store.getState().message).toBe("前回のメッセージ");
  expect(mocks.get).toHaveBeenCalledWith(TIMER_MESSAGE_KEY);
});
it("保存済みの設定を API の入力に変換し、生成したメッセージを保存する", async () => {
  mocks.post.mockResolvedValue(success("始めましょう"));
  const store = await importStore();
  const request = store.getState().request(input);
  expect(store.getState()).toMatchObject({ isGenerating: true, message: "" });
  await request;
  expect(mocks.post).toHaveBeenCalledWith("/v1/messages", {
    body: {
      timerId: "timer",
      type: "start",
      durationSec: 600,
      elapsedSec: 0,
      behavior: "rival",
      objective: "開発",
      purpose: null,
    },
  });
  expect(store.getState()).toMatchObject({
    isGenerating: false,
    message: "始めましょう",
  });
  expect(mocks.set).toHaveBeenCalledWith(TIMER_MESSAGE_KEY, "始めましょう");
});
it("生成に失敗したら通知し、通知しない指定なら通知しない", async () => {
  mocks.post.mockResolvedValue({ error: { error: "failed" } });
  const store = await importStore();
  await store.getState().request(input);
  expect(store.getState()).toMatchObject({ isGenerating: false, message: "" });
  expect(mocks.toast).toHaveBeenCalledWith("メッセージの生成に失敗しました");
  mocks.toast.mockClear();
  await store
    .getState()
    .request({ ...input, isMessageFailureFeedbackEnabled: false });
  expect(mocks.toast).not.toHaveBeenCalled();
});
it("空のメッセージは失敗として扱う", async () => {
  mocks.post.mockResolvedValue(success("  "));
  const store = await importStore();
  await store.getState().request(input);
  expect(store.getState().message).toBe("");
  expect(mocks.toast).toHaveBeenCalledWith("メッセージの生成に失敗しました");
});
it("後から届いた古い応答で新しいメッセージを上書きしない", async () => {
  const first = createDeferred<ReturnType<typeof success>>();
  mocks.post
    .mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce(success("新しい"));
  const store = await importStore();
  const firstRequest = store.getState().request(input);
  await store.getState().request({ ...input, type: "stop" });
  first.resolve(success("古い"));
  await firstRequest;
  expect(store.getState().message).toBe("新しい");
});
it("消去すると生成中の応答を無視し、保存したメッセージも削除する", async () => {
  const pending = createDeferred<ReturnType<typeof success>>();
  mocks.post.mockReturnValue(pending.promise);
  const store = await importStore();
  const request = store.getState().request(input);
  store.getState().clear();
  pending.resolve(success("遅れた"));
  await request;
  expect(store.getState()).toMatchObject({ isGenerating: false, message: "" });
  expect(mocks.remove).toHaveBeenCalledWith(TIMER_MESSAGE_KEY);
});
