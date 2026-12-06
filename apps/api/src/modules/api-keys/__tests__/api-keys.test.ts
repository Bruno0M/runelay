import { beforeAll, expect, spyOn, test } from "bun:test";
import type { ApiKeyView, AuditEventView, Page } from "@runelay/shared";
import { db } from "@/db/connection";
import {
  deleteApiKeyRow,
  findApiKeyView,
  listApiKeyViews,
  ownedKeyMatches,
  saveApiKeyOwner,
} from "@/modules/api-keys/repositories/api-key.repository";
import { listKeyActivity, recordAuditEvent } from "@/modules/api-keys/repositories/audit.repository";
import { createApiKey as createApiKeyService } from "@/modules/api-keys/services/api-key.service";
import { auth } from "@/modules/auth/lib/better-auth";
import { body, call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { joinTeam } from "../../../../test/team-helpers";

let account: TestAccount;

beforeAll(async () => {
  account = await signUp("Chaves");
});

test("creates an api key, shows the secret once and stores only its hash", async () => {
  const response = await call("/v1/api-keys", { method: "POST", cookie: account.cookie, json: { name: "primeira" } });
  expect(response.status).toBe(201);
  const created = (await body<ApiKeyView & { key: string }>(response)).data;
  expect(created.key.startsWith("rnl_")).toBe(true);
  const list = await call("/v1/api-keys", { cookie: account.cookie });
  const keys = (await body<ApiKeyView[]>(list)).data;
  const listed = keys.find((key) => key.id === created.id);
  expect(listed).toMatchObject({ name: "primeira", ownerId: account.userId, expiresAt: null });
  expect(listed).not.toHaveProperty("key");
  const stored = db.query<{ key: string }, [string]>("SELECT key FROM apikey WHERE id = ?").get(created.id);
  expect(stored?.key).not.toBe(created.key);
  const tables = db.query("SELECT name FROM sqlite_master WHERE name = 'api_key_secrets'").all();
  expect(tables).toHaveLength(0);
  const reveal = await call(`/v1/api-keys/${created.id}/secret`, { cookie: account.cookie });
  expect(reveal.status).toBe(404);
});

test("rejects an empty key name", async () => {
  const response = await call("/v1/api-keys", { method: "POST", cookie: account.cookie, json: { name: " " } });
  expect(response.status).toBe(400);
  expect((await body(response)).error?.code).toBe("INVALID_INPUT");
});

test("deletes a key and its owner row, then reports it as missing", async () => {
  const created = await createApiKey(account, "apagar");
  const deleted = await call(`/v1/api-keys/${created.id}`, { method: "DELETE", cookie: account.cookie });
  expect(deleted.status).toBe(200);
  expect(db.query("SELECT 1 FROM api_key_owners WHERE key_id = ?").get(created.id)).toBeNull();
  const again = await call(`/v1/api-keys/${created.id}`, { method: "DELETE", cookie: account.cookie });
  expect(again.status).toBe(404);
  expect((await body(again)).error?.code).toBe("API_KEY_NOT_FOUND");
});

test("keys of another organization are invisible", async () => {
  const other = await signUp("Outra Org");
  const created = await createApiKey(other, "alheia");
  const response = await call(`/v1/api-keys/${created.id}/activity`, { cookie: account.cookie });
  expect(response.status).toBe(404);
  expect(findApiKeyView(account.organizationId, created.id).error?.code).toBe("API_KEY_NOT_FOUND");
});

test("activity merges http and tool calls and paginates", async () => {
  const created = await createApiKey(account, "atividade");
  await call("/v1/memories", { bearer: created.key, headers: { "cf-connecting-ip": "198.51.100.1" } });
  await call("/v1/does-not-exist", { bearer: created.key });
  db.query(
    "INSERT INTO tool_calls (organization_id, api_key_id, source, tool, ok, duration_ms, created_at) VALUES (?, ?, 'github', 'list_issues', 1, 12, '2000-01-01T00:00:00.000Z')",
  ).run(account.organizationId, created.id);
  const first = await call(`/v1/api-keys/${created.id}/activity?limit=2`, { cookie: account.cookie });
  const page = (await body<Page<AuditEventView>>(first)).data;
  expect(page.total).toBe(2);
  expect(page.nextCursor).toBeNull();
  expect(page.items.every((item) => typeof item.ok === "boolean")).toBe(true);
  const smaller = await call(`/v1/api-keys/${created.id}/activity?limit=1`, { cookie: account.cookie });
  const firstPage = (await body<Page<AuditEventView>>(smaller)).data;
  expect(firstPage.items).toHaveLength(1);
  expect(firstPage.nextCursor).toBe(1);
  const last = await call(`/v1/api-keys/${created.id}/activity?limit=1&cursor=1`, { cookie: account.cookie });
  const lastPage = (await body<Page<AuditEventView>>(last)).data;
  expect(lastPage.items[0]).toMatchObject({ kind: "tool", action: "github.list_issues", ok: true, durationMs: 12 });
  expect(lastPage.nextCursor).toBeNull();
});

test("activity rejects an invalid limit", async () => {
  const response = await call("/v1/api-keys/any/activity?limit=0", { cookie: account.cookie });
  expect(response.status).toBe(400);
});

test("repositories report storage failures", async () => {
  const spy = spyOn(db, "query").mockImplementation(() => {
    throw new Error("disk");
  });
  try {
    expect(listApiKeyViews(account.organizationId).error?.code).toBe("STORAGE_FAILED");
    expect(findApiKeyView(account.organizationId, "x").error?.code).toBe("STORAGE_FAILED");
    expect(saveApiKeyOwner(account.organizationId, "x", "y").error?.code).toBe("STORAGE_FAILED");
    expect(ownedKeyMatches(account.organizationId, "u", "x", "h").error?.code).toBe("STORAGE_FAILED");
    expect(deleteApiKeyRow(account.organizationId, "x").error?.code).toBe("STORAGE_FAILED");
    expect(listKeyActivity(account.organizationId, "x", 0, 10).error?.code).toBe("STORAGE_FAILED");
    expect(
      recordAuditEvent({ organizationId: "o", apiKeyId: null, method: "GET", path: "/", status: 200, ip: null }).error
        ?.code,
    ).toBe("STORAGE_FAILED");
  } finally {
    spy.mockRestore();
  }
});

test("createApiKey service propagates failures", async () => {
  const rejected = spyOn(auth.api, "createApiKey").mockRejectedValueOnce(new Error("boom"));
  try {
    const result = await createApiKeyService(account.organizationId, account.userId, "falha");
    expect(result.error?.code).toBe("STORAGE_FAILED");
  } finally {
    rejected.mockRestore();
  }
  db.run("CREATE TEMP TRIGGER block_owner BEFORE INSERT ON api_key_owners BEGIN SELECT RAISE(ABORT, 'blocked'); END");
  try {
    const result = await createApiKeyService(account.organizationId, account.userId, "sem-dono");
    expect(result.error?.code).toBe("STORAGE_FAILED");
    const orphan = db
      .query("SELECT 1 FROM apikey WHERE referenceId = ? AND name = ?")
      .get(account.organizationId, "sem-dono");
    expect(orphan).toBeNull();
  } finally {
    db.run("DROP TRIGGER IF EXISTS temp.block_owner");
  }
});

test("activity of another member's key needs apiKeys.manage", async () => {
  const member = await joinTeam(account, "Curioso");
  const ownerKey = await createApiKey(account, "do-dono");
  const own = await createApiKey(member, "minha");
  const denied = await call(`/v1/api-keys/${ownerKey.id}/activity`, { cookie: member.cookie });
  expect(denied.status).toBe(403);
  expect((await call(`/v1/api-keys/${own.id}/activity`, { cookie: member.cookie })).status).toBe(200);
  expect((await call(`/v1/api-keys/${own.id}/activity`, { cookie: account.cookie })).status).toBe(200);
});

test("filters the key list by name, case-insensitive and with LIKE wildcards escaped", async () => {
  const member = await joinTeam(account, "Buscador");
  const prod = await createApiKey(member, "Busca_Prod");
  const staging = await createApiKey(member, "busca-staging");
  await createApiKey(member, "outra");
  const foreign = await createApiKey(account, "busca-do-dono");
  const search = async (query: string) => {
    const response = await call(`/v1/api-keys?owner=me&query=${encodeURIComponent(query)}`, { cookie: member.cookie });
    expect(response.status).toBe(200);
    return (await body<ApiKeyView[]>(response)).data.map(({ id }) => id).sort();
  };
  expect(await search("BUSCA")).toEqual([prod.id, staging.id].sort());
  expect(await search("busca_")).toEqual([prod.id]);
  expect(await search("%")).toEqual([]);
  expect(await search("busca")).not.toContain(foreign.id);
});
