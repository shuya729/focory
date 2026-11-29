import type { ValidationTargets } from "hono";
import { HTTPException } from "hono/http-exception";
import { validator } from "hono-openapi";
import type z from "zod";

export const validateRequest = <
  Schema extends z.ZodType,
  Target extends keyof ValidationTargets,
>(
  target: Target,
  schema: Schema
) =>
  validator(target, schema, (result) => {
    if (!result.success) {
      throw new HTTPException(400, { message: "Invalid request" });
    }
  });
