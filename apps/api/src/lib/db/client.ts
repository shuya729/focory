import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

export const createDb = (env: CloudflareBindings) => {
  const sql = postgres(env.HYPERDRIVE.connectionString, {
    max: 5,
    fetch_types: false,
  });
  return drizzle(sql);
};

export type DbClient = ReturnType<typeof createDb>;

export const takeFirstRow = <Row>([row]: Row[]): Row => {
  if (!row) {
    throw new Error("Expected the query to return a row");
  }
  return row;
};
