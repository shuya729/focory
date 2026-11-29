import { resolver } from "hono-openapi";
import z from "zod";

export const errorResponseSchema = z.object({
  error: z.string(),
});

export const errorResponse = (description: string) => ({
  description,
  content: {
    "application/json": { schema: resolver(errorResponseSchema) },
  },
});
