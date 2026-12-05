import { useMigrations } from "drizzle-orm/expo-sqlite/migrator";
import { useEffect } from "react";
import { ensureSession } from "@/lib/auth/ensure-session";
import { db, migrations } from "@/lib/db/client";

export function useAppBootstrap() {
  const { error, success: isReady } = useMigrations(db, migrations);

  useEffect(() => {
    // 画面は端末内の SQLite だけで表示できるので、認証の結果は待たない
    ensureSession();
  }, []);

  return { error, isReady };
}
