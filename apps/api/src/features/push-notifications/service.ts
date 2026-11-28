import type { ExpoPushTicket } from "../../lib/expo-push/client";
import type {
  PushNotification,
  PushNotificationsServiceDependencies,
} from "./types";

const DEVICE_NOT_REGISTERED_ERROR = "DeviceNotRegistered";
const MASKED_TOKEN_MIN_LENGTH = 12;

export class PushNotificationsService {
  private readonly dependencies: PushNotificationsServiceDependencies;

  constructor(dependencies: PushNotificationsServiceDependencies) {
    this.dependencies = dependencies;
  }

  /**
   * ユーザーの全端末へ通知を送り、Expo が未登録と返した token を削除する。
   * 送信失敗は呼び出し元のユースケースを止めないよう記録のみ行う。
   */
  async sendToUser(
    userId: string,
    notification: PushNotification
  ): Promise<void> {
    const pushTokens = await this.dependencies.tokenStore.findByUserId(userId);
    if (pushTokens.length === 0) {
      return;
    }

    const tokens = pushTokens.map(({ token }) => token);
    let tickets: ExpoPushTicket[];
    try {
      tickets = await this.dependencies.pushSender.send(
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
          await this.dependencies.tokenStore.deleteByToken(token);
        }
        console.error("Expo push notification failed", {
          errorCode: ticket.details?.error,
          message: ticket.message,
          token: PushNotificationsService.maskToken(token),
        });
      })
    );
  }

  private static maskToken(token: string): string {
    if (token.length <= MASKED_TOKEN_MIN_LENGTH) {
      return token;
    }
    return `${token.slice(0, 8)}...${token.slice(-4)}`;
  }
}
