import { createMiddleware } from "hono/factory";
import { type AuthClient, createAuth } from "../lib/auth/client";
import { createDb, type DbClient } from "../lib/db/client";
import { createRedis, type RedisClient } from "../lib/redis/client";

export interface ClientsVariables {
  auth: AuthClient;
  db: DbClient;
  redis: RedisClient;
}

const withClients = createMiddleware<{
  Bindings: CloudflareBindings;
  Variables: ClientsVariables;
}>(async (c, next) => {
  const db = createDb(c.env);
  const redis = createRedis(c.env);
  const auth = createAuth(c.env, db, redis);
  c.set("auth", auth);
  c.set("db", db);
  c.set("redis", redis);
  await next();
});

export default withClients;
