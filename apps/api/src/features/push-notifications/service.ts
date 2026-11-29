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

export async function sendPushNotificationToUser(
  { db, pushClient }: PushNotificationDependencies,
  userId: string,
  notification: PushNotification
) {
  const tokens = (await findPushTokensByUserId(db, userId)).map(
    ({ token }) => token
  );
  if (tokens.length === 0) {
    return;
  }

  let tickets: Awaited<ReturnType<ExpoPushClient["send"]>>;
  try {
    tickets = await pushClient.send(
      tokens.map((to) => ({ to, ...notification }))
    );
  } catch (cause) {
    console.error("Expo push notification request failed", { cause });
    return;
  }

  await Promise.all(
    tickets.map(async (ticket, index) => {
      const token = tokens[index];
      if (ticket.status === "ok" || !token) {
        return;
      }
      if (ticket.details?.error === DEVICE_NOT_REGISTERED_ERROR) {
        await deletePushToken(db, token);
      }
      console.error("Expo push notification failed", {
        errorCode: ticket.details?.error,
        message: ticket.message,
        token:
          token.length <= MASKED_TOKEN_MIN_LENGTH
            ? token
            : `${token.slice(0, 8)}...${token.slice(-4)}`,
      });
    })
  );
}
