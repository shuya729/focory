import { createServer } from "node:http";
import { createRequire } from "node:module";

const require = createRequire("/opt/srh/package.json");
const Redis = require("ioredis");

const port = Number(process.env.PORT ?? 8079);
const token = process.env.SRH_TOKEN ?? "password";
const connectionString =
  process.env.SRH_CONNECTION_STRING ?? "redis://127.0.0.1:6379";

const redis = new Redis(connectionString, {
  maxRetriesPerRequest: 2,
  enableReadyCheck: true,
});

const readBody = async (request) => {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  if (raw.length === 0) {
    return [];
  }
  return JSON.parse(raw);
};

const sendJson = (response, status, payload) => {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(payload));
};

const normalize = (value) => {
  if (typeof value === "bigint") {
    return Number(value);
  }
  if (Buffer.isBuffer(value)) {
    return value.toString("utf8");
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalize(item));
  }
  return value;
};

const runCommand = async (command) => {
  if (!Array.isArray(command) || command.length === 0) {
    throw new Error("Redis command must be a non-empty array");
  }
  const [name, ...args] = command;
  return normalize(await redis.call(String(name), ...args));
};

const server = createServer(async (request, response) => {
  const header = request.headers.authorization ?? "";
  const presented = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (presented !== token) {
    sendJson(response, 401, { error: "Unauthorized" });
    return;
  }

  try {
    const body = await readBody(request);
    const path = new URL(request.url ?? "/", "http://127.0.0.1").pathname;

    if (path === "/pipeline" || path === "/multi-exec") {
      if (!Array.isArray(body)) {
        sendJson(response, 400, { error: "Pipeline body must be an array" });
        return;
      }
      const batch = path === "/multi-exec" ? redis.multi() : redis.pipeline();
      for (const command of body) {
        if (!Array.isArray(command) || command.length === 0) {
          throw new Error("Pipeline command must be a non-empty array");
        }
        const [name, ...args] = command;
        batch.call(String(name), ...args);
      }
      const results = await batch.exec();
      sendJson(
        response,
        200,
        (results ?? []).map(([error, result]) =>
          error
            ? { error: error.message, result: null }
            : { result: normalize(result) }
        )
      );
      return;
    }

    const result = await runCommand(body);
    sendJson(response, 200, { result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Redis error";
    sendJson(response, 400, { error: message });
  }
});

server.listen(port, "127.0.0.1", () => {
  process.stdout.write(
    `upstash redis proxy listening on http://127.0.0.1:${port}\n`
  );
});
