import { type DbClient, takeFirstRow } from "../../lib/db/client";
import { messages } from "../../lib/db/schema";
import { BEHAVIOR_VALUES } from "./constants";
import type { CreateMessageInput } from "./types";

interface NewMessage extends CreateMessageInput {
  content: string;
  userId: string;
}

export async function insertMessage(db: DbClient, message: NewMessage) {
  const rows = await db
    .insert(messages)
    .values({
      userId: message.userId,
      timerId: message.timerId,
      type: message.type,
      behavior: message.behavior,
      content: message.content,
      objective: message.objective,
      purpose: message.purpose,
      durationSec: message.durationSec,
      elapsedSec: message.elapsedSec,
    })
    .returning({
      id: messages.id,
      timerId: messages.timerId,
      type: messages.type,
      behavior: messages.behavior,
      content: messages.content,
      objective: messages.objective,
      purpose: messages.purpose,
      durationSec: messages.durationSec,
      elapsedSec: messages.elapsedSec,
      createdAt: messages.createdAt,
      updatedAt: messages.updatedAt,
    });
  const row = takeFirstRow(rows);
  const behavior = BEHAVIOR_VALUES.find((value) => value === row.behavior);
  if (!behavior) {
    throw new Error("Stored message contains an invalid behavior");
  }
  return { ...row, behavior };
}
