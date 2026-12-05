import Storage from "expo-sqlite/kv-store";
import { beforeEach, expect, it, vi } from "vitest";
import {
  claimLocalData,
  deleteAccount,
  reauthenticate,
  signInWithProvider,
  signOut,
} from "@/features/account/account-actions";

const mocks = vi.hoisted(() => ({
  timerStatus: "paused",
  discard: vi.fn(),
  ensureSession: vi.fn(),
  syncArchives: vi.fn(),
  selectUnsyncedArchives: vi.fn(),
  deleteLocalRecords: vi.fn(),
  socialSignIn: vi.fn(),
  signOut: vi.fn(),
  deleteUser: vi.fn(),
  listAccounts: vi.fn(),
}));
vi.mock("@/features/timer/stores/timer-store", () => ({
  useTimerStore: {
    getState: () => ({
      timer: { status: mocks.timerStatus },
      discard: mocks.discard,
    }),
  },
}));
vi.mock("@/lib/auth/ensure-session", () => ({
  ensureSession: mocks.ensureSession,
}));
vi.mock("@/features/sync/sync-archives", () => ({
  getSyncCursorKey: (userId: string) => `cursor:${userId}`,
  syncArchives: mocks.syncArchives,
}));
vi.mock("@/features/sync/sync-repository", () => ({
  syncRepository: { selectUnsyncedArchives: mocks.selectUnsyncedArchives },
}));
vi.mock("@/features/account/account-repository", () => ({
  accountRepository: { deleteLocalRecords: mocks.deleteLocalRecords },
}));
vi.mock("@/lib/auth/client", () => ({
  authClient: {
    signIn: { social: mocks.socialSignIn },
    signOut: mocks.signOut,
    deleteUser: mocks.deleteUser,
    listAccounts: mocks.listAccounts,
  },
}));

const CURSOR_KEY = "cursor:user-1";
const OWNER_KEY = "focory:local-data-owner";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.timerStatus = "paused";
  mocks.ensureSession.mockResolvedValue({ id: "user-1", isAnonymous: false });
  mocks.selectUnsyncedArchives.mockReturnValue([]);
  mocks.socialSignIn.mockResolvedValue({ data: {} });
  mocks.signOut.mockResolvedValue({ data: { success: true } });
  mocks.deleteUser.mockResolvedValue({ data: { success: true } });
  Storage.setItemSync(CURSOR_KEY, "1.cursor");
  Storage.removeItemSync(OWNER_KEY);
});

it("サインインは匿名セッションを用意してから、ブラウザで設定画面へ戻るよう要求する", async () => {
  await signInWithProvider("apple");

  expect(mocks.ensureSession).toHaveBeenCalledTimes(1);
  expect(mocks.socialSignIn).toHaveBeenCalledWith({
    provider: "apple",
    callbackURL: "/settings",
  });
});

it("認証できないときはサインインを始めない", async () => {
  mocks.ensureSession.mockResolvedValue(null);

  await expect(signInWithProvider("google")).rejects.toThrow();
  expect(mocks.socialSignIn).not.toHaveBeenCalled();
});

it("ログアウトは同期してから、端末の記録とカーソルを消して新しい匿名ユーザーになる", async () => {
  const result = await signOut();

  expect(result).toBe("signed-out");
  expect(mocks.syncArchives).toHaveBeenCalledTimes(1);
  expect(mocks.signOut).toHaveBeenCalledTimes(1);
  expect(mocks.deleteLocalRecords).toHaveBeenCalledTimes(1);
  expect(Storage.getItemSync(CURSOR_KEY)).toBeNull();
  expect(mocks.discard).toHaveBeenCalledTimes(1);
  expect(mocks.ensureSession).toHaveBeenCalledTimes(2);
});

it("送れない記録が残っていたら、ログアウトせず記録も消さない", async () => {
  mocks.selectUnsyncedArchives.mockReturnValue([{ id: "archive-1" }]);

  const result = await signOut();

  expect(result).toBe("unsynced");
  expect(mocks.signOut).not.toHaveBeenCalled();
  expect(mocks.deleteLocalRecords).not.toHaveBeenCalled();
});

it("認証できないときは、送れたかを確かめられないのでログアウトしない", async () => {
  mocks.ensureSession.mockResolvedValue(null);

  const result = await signOut();

  expect(result).toBe("unsynced");
  expect(mocks.signOut).not.toHaveBeenCalled();
});

it("ログアウトに失敗したら、端末の記録を消さない", async () => {
  mocks.signOut.mockResolvedValue({ error: { status: 500 } });

  await expect(signOut()).rejects.toThrow();
  expect(mocks.deleteLocalRecords).not.toHaveBeenCalled();
});

it.each([
  ["ログアウト", signOut],
  ["アカウントの削除", deleteAccount],
])("タイマーの実行中は %s をしない", async (_, action) => {
  mocks.timerStatus = "running";

  const result = await action();

  expect(result).toBe("timer-running");
  expect(mocks.signOut).not.toHaveBeenCalled();
  expect(mocks.deleteUser).not.toHaveBeenCalled();
});

it("アカウントを削除したら、送っていない記録も確かめずに端末の記録を消す", async () => {
  mocks.selectUnsyncedArchives.mockReturnValue([{ id: "archive-1" }]);

  const result = await deleteAccount();

  expect(result).toBe("deleted");
  expect(mocks.syncArchives).not.toHaveBeenCalled();
  expect(mocks.deleteLocalRecords).toHaveBeenCalledTimes(1);
  expect(Storage.getItemSync(CURSOR_KEY)).toBeNull();
});

it("サインインから時間がたっていて断られたら、サインインし直しが要ると返す", async () => {
  mocks.deleteUser.mockResolvedValue({
    error: { status: 400, code: "SESSION_EXPIRED" },
  });

  const result = await deleteAccount();

  expect(result).toBe("reauthenticate");
  expect(mocks.deleteLocalRecords).not.toHaveBeenCalled();
});

it("サインインし直すときは、今のアカウントと同じサービスを使う", async () => {
  mocks.listAccounts.mockResolvedValue({
    data: [{ providerId: "anonymous" }, { providerId: "google" }],
  });

  const result = await reauthenticate();

  expect(result).toBe("reauthenticated");
  expect(mocks.socialSignIn).toHaveBeenCalledWith({
    provider: "google",
    callbackURL: "/settings",
  });
});

it("サインインし直して別のアカウントになったら、そのことを返す", async () => {
  mocks.listAccounts.mockResolvedValue({ data: [{ providerId: "google" }] });
  mocks.ensureSession
    .mockResolvedValueOnce({ id: "user-1", isAnonymous: false })
    .mockResolvedValue({ id: "user-2", isAnonymous: false });

  const result = await reauthenticate();

  expect(result).toBe("account-mismatch");
});

it("サインイン済みの持ち主から別のユーザーに変わったら、前の持ち主の記録を消す", () => {
  Storage.setItemSync(OWNER_KEY, "user-1");

  claimLocalData("anonymous-user", true);

  expect(mocks.deleteLocalRecords).toHaveBeenCalledTimes(1);
  expect(Storage.getItemSync(CURSOR_KEY)).toBeNull();
  expect(mocks.discard).toHaveBeenCalledTimes(1);
  expect(Storage.getItemSync(OWNER_KEY)).toBeNull();
});

it("匿名ユーザーがサインインしたときは、記録を消さずに持ち主として残す", () => {
  claimLocalData("user-1", false);

  expect(mocks.deleteLocalRecords).not.toHaveBeenCalled();
  expect(Storage.getItemSync(OWNER_KEY)).toBe("user-1");
});

it("持ち主と同じユーザーなら記録を消さない", () => {
  Storage.setItemSync(OWNER_KEY, "user-1");

  claimLocalData("user-1", false);

  expect(mocks.deleteLocalRecords).not.toHaveBeenCalled();
  expect(Storage.getItemSync(OWNER_KEY)).toBe("user-1");
});

it("ログアウトしたら持ち主も消し、次の匿名ユーザーで記録を消し直さない", async () => {
  Storage.setItemSync(OWNER_KEY, "user-1");

  await signOut();

  expect(Storage.getItemSync(OWNER_KEY)).toBeNull();
});
