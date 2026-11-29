const EXPO_PUSH_HEADERS = {
  Accept: "application/json",
  "Accept-Encoding": "gzip, deflate",
  "Content-Type": "application/json",
} as const;

export interface ExpoPushMessage {
  body: string;
  title: string;
  to: string;
}

export interface ExpoPushTicket {
  details?: { error?: string };
  id?: string;
  message?: string;
  status: "error" | "ok";
}

interface ExpoPushSendResponse {
  data?: ExpoPushTicket[];
  errors?: Array<{ code?: string; message?: string }>;
}

export interface ExpoPushClientOptions {
  sendUrl: string;
}

export class ExpoPushClient {
  private readonly sendUrl: string;

  constructor(options: ExpoPushClientOptions) {
    if (!options.sendUrl) {
      throw new Error("Expo push notification is not configured");
    }
    this.sendUrl = options.sendUrl;
  }

  async send(messages: readonly ExpoPushMessage[]): Promise<ExpoPushTicket[]> {
    const response = await fetch(this.sendUrl, {
      method: "POST",
      headers: EXPO_PUSH_HEADERS,
      body: JSON.stringify(messages),
    });
    const result = (await response.json()) as ExpoPushSendResponse;

    if (!response.ok) {
      // Expo のエラー文にはトークンが含まれることがあるため、状態とエラーコードだけを渡す
      throw new Error("Expo push request failed", {
        cause: {
          status: response.status,
          codes: result.errors?.map(({ code }) => code),
        },
      });
    }
    if (result.data?.length !== messages.length) {
      throw new Error(
        "Expo push response did not include a ticket for every message"
      );
    }
    return result.data;
  }
}
