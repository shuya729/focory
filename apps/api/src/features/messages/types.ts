import type z from "zod";
import type { BEHAVIOR_VALUES, MESSAGE_TYPE_VALUES } from "./constants";
import type { postMessageJsonSchema } from "./schemas";

export type MessageType = (typeof MESSAGE_TYPE_VALUES)[number];
export type BehaviorValue = (typeof BEHAVIOR_VALUES)[number];
export type CreateMessageInput = z.infer<typeof postMessageJsonSchema>;
