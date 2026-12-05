import type { DbClient } from "../../lib/db/client";
import type { ExpoPushClient } from "../../lib/expo-push/client";
import {
  deletePushToken,
  findPushTokensBySessionId,
} from "../push-tokens/repository";

const DEVICE_NOT_REGISTERED_ERROR = "DeviceNotRegistered";
const MASKED_TOKEN_MIN_LENGTH = 12;

export interface PushNotification {
  body: string;
  title: string;
}

export interface PushNotificationDependencies {
  db: DbClient;
  pushClient: Pick<ExpoPushClient, "send">;
}

// 通知は付随的な処理なので、失敗してもログに残すだけにする
// 通知はアプリを離れた端末だけに届けるため、リクエストしたセッションのトークンにだけ送る
export async function sendPushNotificationToSession(
  { db, pushClient }: PushNotificationDependencies,
  sessionId: string,
  notification: PushNotification
) {
  try {
    const tokens = (await findPushTokensBySessionId(db, sessionId)).map(
      ({ token }) => token
    );
    if (tokens.length === 0) {
      return;
    }
    const tickets = await pushClient.send(
      tokens.map((to) => ({ to, ...notification }))
    );
    await Promise.all(
      tickets.map(async (ticket, index) => {
        const token = tokens[index];
        if (ticket.status === "ok" || !token) {
          return;
        }
        if (ticket.details?.error === DEVICE_NOT_REGISTERED_ERROR) {
          await deletePushToken(db, token);
        }
        // Expo のエラー文にはトークンが含まれるため、記録しない
        console.error("Expo push notification failed", {
          errorCode: ticket.details?.error,
          token:
            token.length <= MASKED_TOKEN_MIN_LENGTH
              ? token
              : `${token.slice(0, 8)}...${token.slice(-4)}`,
        });
      })
    );
  } catch {
    // DB や Expo のエラー本文にはトークンが含まれうるため、詳細は記録しない
    console.error("Push notification delivery failed");
  }
}
