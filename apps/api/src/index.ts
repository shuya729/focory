import { Hono } from "hono";
import { logger } from "hono/logger";
import contacts from "./features/contacts/route";
import messages from "./features/messages/route";
import pushTokens from "./features/push-tokens/route";
import sync from "./features/sync/route";
import { apiCors } from "./middleware/api-cors";
import { handleError } from "./middleware/handle-error";
import { type ClientsVariables, withClients } from "./middleware/with-clients";

const app = new Hono<{
  Variables: ClientsVariables;
}>()
  .basePath("/v1")
  .use(logger())
  .use(apiCors)
  .use(withClients)
  .on(["POST", "GET"], "/auth/*", (c) => c.get("auth").handler(c.req.raw))
  .onError(handleError)
  .route("/contacts", contacts)
  .route("/push-tokens", pushTokens)
  .route("/messages", messages)
  .route("/sync", sync);

export type AppType = typeof app;
export default app;
