import type {
  ExpoPushMessage,
  ExpoPushTicket,
} from "../../lib/expo-push/client";

export interface PushNotification {
  body: string;
  title: string;
}

export interface PushTokenStore {
  deleteByToken(token: string): Promise<unknown>;
  findByUserId(userId: string): Promise<Array<{ token: string }>>;
}

export interface PushSender {
  send(messages: readonly ExpoPushMessage[]): Promise<ExpoPushTicket[]>;
}

export interface PushNotificationsServiceDependencies {
  pushSender: PushSender;
  tokenStore: PushTokenStore;
}
