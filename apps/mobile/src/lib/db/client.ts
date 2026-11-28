import { drizzle } from "drizzle-orm/expo-sqlite";
import { openDatabaseSync } from "expo-sqlite";
import migrationBundle from "../../../drizzle/migrations";

// useLiveQuery が書き込みを検知して再取得できるよう、変更通知を有効にする
const expoDatabase = openDatabaseSync("db.db", { enableChangeListener: true });

export const db = drizzle(expoDatabase);
export const migrations = migrationBundle;
