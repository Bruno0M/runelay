import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { env } from "@/config/env";
import { MCP_BATCH_LIMIT } from "@/modules/gateway/constants/sandbox.constants";
import { call, resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";

const previousLimit = env.RUNELAY_RATE_LIMIT_PER_MINUTE;
let account: TestAccount;

const ping = (id: number) => ({ jsonrpc: "2.0", id, method: "ping" });

const post = (json: unknown) =>
  call("/v1/mcp", {
    method: "POST",
    cookie: account.cookie,
    headers: { accept: "application/json, text/event-stream" },
    json,
  });

beforeAll(async () => {
  resetDatabase();
  account = await signUp("Batch");
});

afterAll(() => {
  env.RUNELAY_RATE_LIMIT_PER_MINUTE = previousLimit;
});

describe("/v1/mcp message rate limit", () => {
  test("rejects a batch above the cap", async () => {
    const response = await post(Array.from({ length: MCP_BATCH_LIMIT + 1 }, (_, index) => ping(index)));
    expect(response.status).toBe(400);
  });

  test("counts each batch item against the session limit", async () => {
    env.RUNELAY_RATE_LIMIT_PER_MINUTE = 5;
    const first = await post([ping(1), ping(2), ping(3)]);
    expect(first.status).toBe(200);
    const second = await post([ping(4), ping(5), ping(6)]);
    expect(second.status).toBe(429);
    expect(Number(second.headers.get("retry-after"))).toBeGreaterThan(0);
    const single = await post(ping(7));
    expect(single.status).toBe(200);
  });
});
