import { cors } from "hono/cors";

const ALLOW_HEADERS = ["Content-Type"];
const ALLOW_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];
const CORS_MAX_AGE_SECONDS = 86_400;

const apiCors = cors({
  origin: (_origin, c) => (c.env as CloudflareBindings).CORS_ORIGIN,
  allowHeaders: ALLOW_HEADERS,
  allowMethods: ALLOW_METHODS,
  maxAge: CORS_MAX_AGE_SECONDS,
});

export default apiCors;
