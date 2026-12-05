// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { type ReactNode, StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePushTokenRegistration } from "@/hooks/use-push-token-registration";

const mocks = vi.hoisted(() => ({
  sessionId: "session-1" as string | undefined,
  ensureSession: vi.fn(),
  getToken: vi.fn(),
  post: vi.fn(),
  toast: vi.fn(),
}));
vi.mock("@/lib/auth/client", () => ({
  authClient: {
    useSession: () => ({
      data: mocks.sessionId ? { session: { id: mocks.sessionId } } : null,
    }),
  },
}));
vi.mock("@/lib/auth/ensure-session", () => ({
  ensureSession: mocks.ensureSession,
}));
vi.mock("@/lib/notifications/client", () => ({
  getCurrentDevicePushToken: mocks.getToken,
}));
vi.mock("@/lib/api/client", () => ({ fetchClient: { POST: mocks.post } }));
vi.mock("@/lib/toast", () => ({ showErrorToast: mocks.toast }));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.sessionId = "session-1";
  mocks.ensureSession.mockResolvedValue({ id: "user" });
  mocks.getToken.mockResolvedValue("token");
  mocks.post.mockResolvedValue({ data: {} });
});
afterEach(cleanup);

it("セッションごとに、取得したトークンを一度だけ登録する", async () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <StrictMode>{children}</StrictMode>
  );
  const { rerender } = renderHook(() => usePushTokenRegistration(), {
    wrapper,
  });
  rerender();
  await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
  expect(mocks.post).toHaveBeenCalledWith("/v1/push-tokens", {
    body: { token: "token" },
  });
});
it("セッションが変わったら登録し直す", async () => {
  const { rerender } = renderHook(() => usePushTokenRegistration());
  await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
  mocks.sessionId = "session-2";
  rerender();
  await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(2));
});
it("セッションがなければ登録しない", async () => {
  mocks.sessionId = undefined;
  renderHook(() => usePushTokenRegistration());
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(mocks.ensureSession).not.toHaveBeenCalled();
  expect(mocks.post).not.toHaveBeenCalled();
});
it("許可されずトークンがなければAPIを呼ばない", async () => {
  mocks.getToken.mockResolvedValue(null);
  renderHook(() => usePushTokenRegistration());
  await waitFor(() => expect(mocks.getToken).toHaveBeenCalledTimes(1));
  expect(mocks.post).not.toHaveBeenCalled();
  expect(mocks.toast).not.toHaveBeenCalled();
});
it("認証できていなければ、トークンを取得せず失敗も通知しない", async () => {
  mocks.ensureSession.mockResolvedValue(null);
  renderHook(() => usePushTokenRegistration());
  await waitFor(() => expect(mocks.ensureSession).toHaveBeenCalledTimes(1));
  expect(mocks.getToken).not.toHaveBeenCalled();
  expect(mocks.post).not.toHaveBeenCalled();
  expect(mocks.toast).not.toHaveBeenCalled();
});
it.each([
  ["トークン取得", () => mocks.getToken.mockRejectedValue(new Error("denied"))],
  ["API登録", () => mocks.post.mockResolvedValue({ error: { error: "bad" } })],
])("%s の失敗を通知する", async (_label, arrange) => {
  arrange();
  renderHook(() => usePushTokenRegistration());
  await waitFor(() =>
    expect(mocks.toast).toHaveBeenCalledWith("通知設定の登録に失敗しました")
  );
});
