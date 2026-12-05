import Storage from "expo-sqlite/kv-store";
import { fetchClient } from "@/lib/api/client";
import { ensureSession } from "@/lib/auth/ensure-session";
import { syncRepository } from "./sync-repository";

const SYNC_PUSH_BATCH_SIZE = 500;

export const getSyncCursorKey = (userId: string) =>
  `focory:sync-cursor:${userId}`;

let pendingSync: Promise<void> | null = null;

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
        if (data.meta.cursor) {
          Storage.setItemSync(cursorKey, data.meta.cursor);
        }
        hasMore = data.meta.hasMore;
      }
    } catch {
      // 通信できないときは fetch が例外を投げる。次のきっかけで再実行する
    } finally {
      pendingSync = null;
    }
  })();
  return pendingSync;
}
