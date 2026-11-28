import type { ErrorHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import { TextGenerationError, ValidationError } from "../errors";

const TEXT_GENERATION_FAILED_MESSAGE = "Failed to generate message";
const INTERNAL_SERVER_ERROR_MESSAGE = "Internal server error";

export const handleError: ErrorHandler = (error, c) => {
  if (error instanceof ValidationError) {
    return c.json({ error: error.message }, 400);
  }

  if (error instanceof HTTPException) {
    if (error.cause) {
      console.error(error.cause);
    }
    return c.json({ error: error.message }, error.status);
  }

  // 5xx は内部の事情を含みうるため、詳細はログにだけ残し固定の文言を返す
  console.error(error.cause ?? error);
  if (error instanceof TextGenerationError) {
    return c.json({ error: TEXT_GENERATION_FAILED_MESSAGE }, 502);
  }
  return c.json({ error: INTERNAL_SERVER_ERROR_MESSAGE }, 500);
};
