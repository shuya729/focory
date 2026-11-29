import type { DbClient } from "../../lib/db/client";
import type { ExpoPushClient } from "../../lib/expo-push/client";
import {
  deletePushToken,
  findPushTokensByUserId,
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

// DB エラーの本文には SQL の引数（トークンなど）が含まれるため、記録するのはエラーコードだけにする
const getDatabaseErrorCode = (error: unknown) => {
  const cause = error instanceof Error ? error.cause : undefined;
  return typeof cause === "object" && cause !== null && "code" in cause
    ? String(cause.code)
    : undefined;
};

// 通知は付随的な処理なので、失敗してもログに残すだけにする
export async function sendPushNotificationToUser(
  { db, pushClient }: PushNotificationDependencies,
  userId: string,
  notification: PushNotification
) {
  let tokens: string[];
  try {
    tokens = (await findPushTokensByUserId(db, userId)).map(
      ({ token }) => token
    );
  } catch (error) {
    console.error("Failed to load push tokens", {
      code: getDatabaseErrorCode(error),
    });
    return;
  }
  if (tokens.length === 0) {
    return;
  }

  let tickets: Awaited<ReturnType<ExpoPushClient["send"]>>;
  try {
    tickets = await pushClient.send(
      tokens.map((to) => ({ to, ...notification }))
    );
  } catch (error) {
    console.error("Expo push request failed", {
      cause: error instanceof Error ? error.cause : undefined,
    });
    return;
  }

  await Promise.all(
    tickets.map(async (ticket, index) => {
      const token = tokens[index];
      if (ticket.status === "ok" || !token) {
        return;
      }
      // Expo のエラー文にはトークンがそのまま含まれるため、エラーコードだけを記録する
      console.error("Expo push notification failed", {
        errorCode: ticket.details?.error,
        token:
          token.length <= MASKED_TOKEN_MIN_LENGTH
            ? token
            : `${token.slice(0, 8)}...${token.slice(-4)}`,
      });
      if (ticket.details?.error !== DEVICE_NOT_REGISTERED_ERROR) {
        return;
      }
      try {
        await deletePushToken(db, token);
      } catch (error) {
        console.error("Failed to delete unregistered push token", {
          code: getDatabaseErrorCode(error),
        });
      }
    })
  );
}
