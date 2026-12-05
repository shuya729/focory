import { beforeEach, expect, it, vi } from "vitest";
import { createDeferred } from "../../../deferred";

const MESSAGE_KEY = "focory:timer-message";
const mocks = vi.hoisted(() => ({
  ensureSession: vi.fn(),
  post: vi.fn(),
  toast: vi.fn(),
}));
vi.mock("@/lib/auth/ensure-session", () => ({
  ensureSession: mocks.ensureSession,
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
const importStorage = async () =>
  (await import("expo-sqlite/kv-store")).default;
const readSavedMessage = async () =>
  JSON.parse((await importStorage()).getItemSync(MESSAGE_KEY) ?? "null");
const importStore = async () =>
  (await import("@/features/timer/stores/timer-message-store"))
    .useTimerMessageStore;

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  mocks.ensureSession.mockResolvedValue({ id: "user" });
});

it("前回のメッセージを読み込んで表示する", async () => {
  (await importStorage()).setItemSync(
    MESSAGE_KEY,
    JSON.stringify({ state: { message: "前回のメッセージ" }, version: 0 })
  );
  const store = await importStore();
  expect(store.getState()).toMatchObject({
    isGenerating: false,
    message: "前回のメッセージ",
  });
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
    signal: expect.any(AbortSignal),
  });
  expect(store.getState()).toMatchObject({
    isGenerating: false,
    message: "始めましょう",
  });
  expect(await readSavedMessage()).toEqual({
    state: { message: "始めましょう" },
    version: 0,
  });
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
it("認証できていなければ API を呼ばず、生成の失敗として通知する", async () => {
  mocks.ensureSession.mockResolvedValue(null);
  const store = await importStore();
  await store.getState().request(input);
  expect(mocks.post).not.toHaveBeenCalled();
  expect(store.getState()).toMatchObject({ isGenerating: false, message: "" });
  expect(mocks.toast).toHaveBeenCalledWith("メッセージの生成に失敗しました");
});
it("空のメッセージは失敗として扱う", async () => {
  mocks.post.mockResolvedValue(success("  "));
  const store = await importStore();
  await store.getState().request(input);
  expect(store.getState().message).toBe("");
  expect(mocks.toast).toHaveBeenCalledWith("メッセージの生成に失敗しました");
});
const signalOfCall = (index: number): AbortSignal =>
  mocks.post.mock.calls[index]?.[1].signal;

it("新しい要求で古い要求を中止し、古い応答で上書きしない", async () => {
  const first = createDeferred<ReturnType<typeof success>>();
  mocks.post
    .mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce(success("新しい"));
  const store = await importStore();
  const firstRequest = store.getState().request(input);
  await vi.waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
  await store.getState().request({ ...input, type: "stop" });
  expect(signalOfCall(0).aborted).toBe(true);
  first.resolve(success("古い"));
  await firstRequest;
  expect(store.getState().message).toBe("新しい");
});
it("消去すると生成中の要求を中止し、保存したメッセージも削除する", async () => {
  const pending = createDeferred<ReturnType<typeof success>>();
  mocks.post.mockReturnValue(pending.promise);
  const store = await importStore();
  const request = store.getState().request(input);
  await vi.waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
  store.getState().clear();
  expect(signalOfCall(0).aborted).toBe(true);
  pending.resolve(success("遅れた"));
  await request;
  expect(store.getState()).toMatchObject({ isGenerating: false, message: "" });
  expect(await readSavedMessage()).toMatchObject({ state: { message: "" } });
});
it("認証の確認中に消去されたら API を呼ばず、通知もしない", async () => {
  const session = createDeferred<{ id: string }>();
  mocks.ensureSession.mockReturnValue(session.promise);
  const store = await importStore();
  const request = store.getState().request(input);
  store.getState().clear();
  session.resolve({ id: "user" });
  await request;
  expect(mocks.post).not.toHaveBeenCalled();
  expect(mocks.toast).not.toHaveBeenCalled();
});
it("中止した要求の失敗は通知しない", async () => {
  const pending = createDeferred<ReturnType<typeof success>>();
  mocks.post.mockReturnValue(pending.promise);
  const store = await importStore();
  const request = store.getState().request(input);
  await vi.waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
  store.getState().clear();
  pending.reject(new DOMException("Aborted", "AbortError"));
  await request;
  expect(mocks.toast).not.toHaveBeenCalled();
  expect(store.getState().isGenerating).toBe(false);
});
