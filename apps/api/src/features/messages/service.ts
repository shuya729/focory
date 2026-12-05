import { TextGenerationError } from "../../errors";
import type { LlmClient } from "../../lib/llm/client";
import {
  type PushNotificationDependencies,
  sendPushNotificationToSession,
} from "../push-notifications/service";
import { buildPrompt } from "./prompts";
import { insertMessage } from "./repository";
import type { CreateMessageInput } from "./types";

const LEADING_QUOTE_REGEX = /^["「『]/;
const TRAILING_QUOTE_REGEX = /["」』]$/;
const MESSAGE_NOTIFICATION_TITLE = "Focory";

export interface MessageDependencies extends PushNotificationDependencies {
  llmClient: Pick<LlmClient, "generateText">;
  waitUntil: (promise: Promise<unknown>) => void;
}

export async function createMessage(
  { db, llmClient, pushClient, waitUntil }: MessageDependencies,
  { sessionId, userId }: { sessionId: string; userId: string },
  input: CreateMessageInput
) {
  const generatedText = await llmClient.generateText(
    buildPrompt({
      type: input.type,
      behavior: input.behavior,
      objective: input.objective,
      purpose: input.purpose,
    })
  );
  const content = generatedText
    .trim()
    .replace(LEADING_QUOTE_REGEX, "")
    .replace(TRAILING_QUOTE_REGEX, "")
    .trim();
  if (!content) {
    throw new TextGenerationError("Failed to generate message", {
      cause: new Error("Generated text did not include usable message content"),
    });
  }
  const message = await insertMessage(db, { ...input, userId, content });
  if (input.type === "stop") {
    waitUntil(
      sendPushNotificationToSession({ db, pushClient }, sessionId, {
        title: MESSAGE_NOTIFICATION_TITLE,
        body: message.content,
      })
    );
  }
  return message;
}
