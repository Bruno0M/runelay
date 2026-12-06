import { afterEach, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stripVTControlCharacters } from "node:util";

process.env.RUNELAY_HOME = mkdtempSync(join(tmpdir(), "runelay-secrets-"));
process.env.RUNELAY_URL = "https://runelay.test";
process.env.RUNELAY_API_KEY = "rl_test_key_abcdefghijklmnop";

const { secretsCommand, SECRETS_EMPTY_MESSAGE } = await import("../secrets.command");
const { COMMAND_GUIDE } = await import("../../constants/cli.constants");
const original = { fetch: globalThis.fetch, log: console.log, write: process.stdout.write };

const serve = (payload: unknown, status = 200) => {
  const requests: { url: string; method: string; authorization: string | null }[] = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    requests.push({
      url: String(input),
      method: init?.method ?? "GET",
      authorization: new Headers(init?.headers).get("authorization"),
    });
    return Response.json(payload, { status });
  }) as typeof fetch;
  return requests;
};

const capture = () => {
  const lines: string[] = [];
  console.log = (...values: unknown[]) => lines.push(stripVTControlCharacters(values.join(" ")));
  process.stdout.write = ((chunk: string) => lines.push(chunk.trim()) > 0) as typeof process.stdout.write;
  return lines;
};

afterEach(() => {
  globalThis.fetch = original.fetch;
  console.log = original.log;
  process.stdout.write = original.write;
});

test("lists granted secret names from the key-only route", async () => {
  const requests = serve({
    data: [
      { name: "qa-login", updatedAt: new Date().toISOString() },
      { name: "staging-db", updatedAt: new Date().toISOString() },
    ],
    error: null,
  });
  const lines = capture();
  const result = await secretsCommand([]);
  expect(result.error).toBeNull();
  expect(requests).toEqual([
    {
      url: "https://runelay.test/v1/secrets/granted",
      method: "GET",
      authorization: "Bearer rl_test_key_abcdefghijklmnop",
    },
  ]);
  expect(lines).toHaveLength(2);
  expect(lines[0]).toStartWith("qa-login");
  expect(lines[1]).toStartWith("staging-db");
});

test("list alias, json output and empty state", async () => {
  serve({ data: [{ name: "qa-login", updatedAt: "2026-12-01T00:00:00.000Z" }], error: null });
  const json = capture();
  expect((await secretsCommand(["list", "--json"])).error).toBeNull();
  expect(JSON.parse(json[0] ?? "")).toEqual({
    ok: true,
    secrets: [{ name: "qa-login", updatedAt: "2026-12-01T00:00:00.000Z" }],
  });
  serve({ data: [], error: null });
  const empty = capture();
  expect((await secretsCommand(["list"])).error).toBeNull();
  expect(empty).toEqual([SECRETS_EMPTY_MESSAGE]);
});

test("rejects other actions and points to the dashboard", async () => {
  const requests = serve({ data: [], error: null });
  for (const args of [["add", "x"], ["rotate"], ["list", "extra"]]) {
    const result = await secretsCommand(args);
    expect(result.error?.code).toBe("INVALID_INPUT");
    expect(result.error?.message).toContain("dashboard");
  }
  expect(requests).toEqual([]);
  expect(COMMAND_GUIDE.secrets.details).toContain("dashboard");
});

test("surfaces the server error", async () => {
  serve({ data: null, error: { code: "FORBIDDEN", message: "nope" } }, 403);
  const result = await secretsCommand([]);
  expect(result.error).toMatchObject({ code: "FORBIDDEN", message: "nope" });
});
