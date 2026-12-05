// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useAppBootstrap } from "@/hooks/use-app-bootstrap";

const mocks = vi.hoisted(() => ({
  migration: { success: true, error: undefined as Error | undefined },
  ensureSession: vi.fn(),
}));
vi.mock("@/lib/auth/ensure-session", () => ({
  ensureSession: mocks.ensureSession,
}));
vi.mock("drizzle-orm/expo-sqlite/migrator", () => ({
  useMigrations: () => mocks.migration,
}));
vi.mock("@/lib/db/client", () => ({ db: {}, migrations: {} }));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.migration = { success: true, error: undefined };
  mocks.ensureSession.mockReturnValue(new Promise(() => undefined));
});
afterEach(cleanup);

it("認証の完了を待たずに、DB の準備ができたら表示できる", () => {
  const { result } = renderHook(() => useAppBootstrap());

  expect(result.current).toEqual({ error: undefined, isReady: true });
  expect(mocks.ensureSession).toHaveBeenCalledTimes(1);
});

it("DB の準備中は表示しない", () => {
  mocks.migration.success = false;

  const { result } = renderHook(() => useAppBootstrap());

  expect(result.current.isReady).toBe(false);
});

it("DB の初期化に失敗したらエラーを返す", () => {
  const error = new Error("Migration failed");
  mocks.migration = { success: false, error };

  const { result } = renderHook(() => useAppBootstrap());

  expect(result.current).toEqual({ error, isReady: false });
});

it("再レンダーしても認証を開始し直さない", () => {
  const { rerender } = renderHook(() => useAppBootstrap());

  rerender();

  expect(mocks.ensureSession).toHaveBeenCalledTimes(1);
});
