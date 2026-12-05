import { beforeAll, expect, test } from "bun:test";
import { body, call, createApiKey, resetDatabase, signUp, type TestAccount } from "../../test/helpers";

let account: TestAccount;

beforeAll(async () => {
  resetDatabase();
  account = await signUp();
});

test("health answers ok", async () => {
  const response = await call("/health");
  expect(await response.text()).toBe("ok");
});

test("unknown api routes return NOT_FOUND", async () => {
  const response = await call("/v1/nope");
  expect(response.status).toBe(404);
  expect((await body(response)).error?.code).toBe("NOT_FOUND");
});

test("non api routes fall back to the web index", async () => {
  const response = await call("/some/page");
  expect(await response.text()).toContain("<title>runelay</title>");
});

test("session cookie and api key both authenticate", async () => {
  const me = await call("/v1/me", { cookie: account.cookie });
  expect(me.status).toBe(200);
  const key = await createApiKey(account);
  expect(key.key.startsWith("rnl_")).toBe(true);
  const memories = await call("/v1/memories", { bearer: key.key });
  expect(memories.status).toBe(200);
});

test("hashed assets are cached immutably while html is not", async () => {
  const asset = await call("/assets/app.js");
  expect(asset.status).toBe(200);
  expect(asset.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
  const missing = await call("/assets/missing.js");
  expect(missing.headers.get("cache-control")).toBeNull();
  const page = await call("/some/page");
  expect(page.headers.get("cache-control")).toBeNull();
});
