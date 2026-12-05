import { beforeEach, expect, it, vi } from "vitest";
import { ensureSession } from "@/lib/auth/ensure-session";
import { createDeferred } from "../../deferred";

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  signIn: vi.fn(),
}));
vi.mock("@/lib/auth/client", () => ({
  authClient: {
    getSession: mocks.session,
    signIn: { anonymous: mocks.signIn },
  },
}));

const user = { id: "user" };

beforeEach(() => {
  vi.resetAllMocks();
});

it("既存のセッションがあれば、匿名サインインせずにそのユーザーを返す", async () => {
  mocks.session.mockResolvedValue({ data: { user }, error: null });

  await expect(ensureSession()).resolves.toEqual(user);

  expect(mocks.signIn).not.toHaveBeenCalled();
});

it("セッションがないと確かめられたら、匿名サインインしたユーザーを返す", async () => {
  mocks.session.mockResolvedValue({ data: null, error: null });
  mocks.signIn.mockResolvedValue({ data: { user }, error: null });

  await expect(ensureSession()).resolves.toEqual(user);

  expect(mocks.signIn).toHaveBeenCalledTimes(1);
});

it("セッションの確認に失敗したら、匿名サインインせずに null を返す", async () => {
  mocks.session.mockResolvedValue({ data: null, error: new Error("offline") });

  await expect(ensureSession()).resolves.toBeNull();

  expect(mocks.signIn).not.toHaveBeenCalled();
});

it("通信の例外は投げずに null を返す", async () => {
  mocks.session.mockRejectedValue(new TypeError("Network request failed"));

  await expect(ensureSession()).resolves.toBeNull();

  expect(mocks.signIn).not.toHaveBeenCalled();
});

it("匿名サインインに失敗したら null を返す", async () => {
  mocks.session.mockResolvedValue({ data: null, error: null });
  mocks.signIn.mockResolvedValue({ data: null, error: new Error("failed") });

  await expect(ensureSession()).resolves.toBeNull();
});

it("実行中に呼ばれたら同じ処理の結果を共有し、終わった後は改めて確認する", async () => {
  const session = createDeferred<{
    data: { user: typeof user };
    error: null;
  }>();
  mocks.session.mockReturnValueOnce(session.promise);

  const first = ensureSession();
  const second = ensureSession();
  session.resolve({ data: { user }, error: null });

  await expect(first).resolves.toEqual(user);
  await expect(second).resolves.toEqual(user);
  expect(mocks.session).toHaveBeenCalledTimes(1);

  mocks.session.mockResolvedValue({ data: null, error: new Error("offline") });
  await expect(ensureSession()).resolves.toBeNull();
  expect(mocks.session).toHaveBeenCalledTimes(2);
});
