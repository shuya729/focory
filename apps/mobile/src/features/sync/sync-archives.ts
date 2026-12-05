import Storage from "expo-sqlite/kv-store";
import { fetchClient } from "@/lib/api/client";
import { ensureSession } from "@/lib/auth/ensure-session";
import { syncRepository } from "./sync-repository";

// サーバーが1回の push で受け取る上限に合わせる
const SYNC_PUSH_BATCH_SIZE = 500;

export const getSyncCursorKey = (userId: string) =>
  `focory:sync-cursor:${userId}`;

let pendingSync: Promise<void> | null = null;

/**
 * 未送信の記録をサーバーへ送り（push）、他の端末の変更を取り込む（pull）。
 * サインイン済みのときだけ同期する。実行中に呼ばれたら、実行中の同期の完了を待つ。
 * 失敗しても例外を投げない。オフラインでも正常な動作のため、次のきっかけで再実行する。
 */
export function syncArchives(): Promise<void> {
  pendingSync ??= (async () => {
    try {
      const user = await ensureSession();
      if (!user || user.isAnonymous) {
        return;
      }

      let unsynced =
        syncRepository.selectUnsyncedArchives(SYNC_PUSH_BATCH_SIZE);
      while (unsynced.length > 0) {
        const { error } = await fetchClient.POST("/v1/sync/push", {
          body: {
            archives: unsynced.map((archive) => ({
              id: archive.id,
              timerId: archive.timerId,
              startAt: archive.startAt.toISOString(),
              endAt: archive.endAt.toISOString(),
              updatedAt: archive.updatedAt.toISOString(),
            })),
          },
        });
        if (error) {
          return;
        }
        syncRepository.markArchivesSynced(unsynced);
        unsynced = syncRepository.selectUnsyncedArchives(SYNC_PUSH_BATCH_SIZE);
      }

      const cursorKey = getSyncCursorKey(user.id);
      let hasMore = true;
      while (hasMore) {
        const cursor = Storage.getItemSync(cursorKey) ?? undefined;
        const { data, error } = await fetchClient.GET("/v1/sync/pull", {
          params: { query: { cursor } },
        });
        if (error) {
          return;
        }
        syncRepository.upsertPulledArchives(data.data.archives);
        if (data.data.cursor) {
          Storage.setItemSync(cursorKey, data.data.cursor);
        }
        hasMore = data.data.hasMore;
      }
    } catch {
      // 通信できないときは fetch が例外を投げる。次のきっかけで再実行する
    } finally {
      pendingSync = null;
    }
  })();
  return pendingSync;
}
