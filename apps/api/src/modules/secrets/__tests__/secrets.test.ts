import { beforeAll, describe, expect, test } from "bun:test";
import type { SecretView } from "@runelay/shared";
import { db } from "@/db/connection";
import { body, call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { joinTeam } from "../../../../test/team-helpers";

const VALUE = "hunter2-test-login";

let account: TestAccount;
let key: { id: string; key: string };

const createSecret = async (name: string, apiKeyIds: string[] = [], value = VALUE) => {
  const response = await call("/v1/secrets", {
    method: "POST",
    cookie: account.cookie,
    json: { name, value, apiKeyIds },
  });
  return { response, ...(await body<SecretView>(response)) };
};

beforeAll(async () => {
  account = await signUp("Segredos");
  key = await createApiKey(account, "agente");
});

describe("secrets with a session", () => {
  test("creates a secret sealed at rest and never returns its value", async () => {
    const { response, data } = await createSecret("staging-login", [key.id]);
    expect(response.status).toBe(201);
    expect(data).toMatchObject({ name: "staging-login", apiKeyIds: [key.id], createdBy: account.userId });
    expect(JSON.stringify(data)).not.toContain(VALUE);
    const stored = db.query<{ sealed: string }, [string]>("SELECT sealed FROM user_secrets WHERE id = ?").get(data.id);
    expect(stored?.sealed).toBeDefined();
    expect(stored?.sealed).not.toContain(VALUE);
    const list = await call("/v1/secrets", { cookie: account.cookie });
    expect(list.status).toBe(200);
    const text = await list.text();
    expect(text).not.toContain(VALUE);
    expect(text).not.toContain("sealed");
    const listed = (JSON.parse(text) as { data: SecretView[] }).data.find((secret) => secret.id === data.id);
    expect(listed).toMatchObject({ name: "staging-login", apiKeyIds: [key.id] });
  });

  test("rejects a duplicate name and unknown api keys", async () => {
    await createSecret("duplicated");
    const again = await createSecret("duplicated");
    expect(again.response.status).toBe(409);
    expect(again.error?.code).toBe("ALREADY_EXISTS");
    const other = await signUp("Outra");
    const foreign = await createApiKey(other, "alheia");
    const unknown = await createSecret("foreign-key", [foreign.id]);
    expect(unknown.response.status).toBe(404);
    expect(unknown.error?.code).toBe("API_KEY_NOT_FOUND");
  });

  test("rotates the value and grants without echoing the value", async () => {
    const { data } = await createSecret("rotating", [key.id]);
    const before = db.query<{ sealed: string }, [string]>("SELECT sealed FROM user_secrets WHERE id = ?").get(data.id);
    const response = await call(`/v1/secrets/${data.id}`, {
      method: "PATCH",
      cookie: account.cookie,
      json: { value: "rotated-value", apiKeyIds: [] },
    });
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text).not.toContain("rotated-value");
    expect((JSON.parse(text) as { data: SecretView }).data.apiKeyIds).toEqual([]);
    const after = db.query<{ sealed: string }, [string]>("SELECT sealed FROM user_secrets WHERE id = ?").get(data.id);
    expect(after?.sealed).not.toBe(before?.sealed);
    const missing = await call("/v1/secrets/nope", {
      method: "PATCH",
      cookie: account.cookie,
      json: { apiKeyIds: [] },
    });
    expect(missing.status).toBe(404);
    expect((await body(missing)).error?.code).toBe("SECRET_NOT_FOUND");
  });

  test("deletes a secret with its grants", async () => {
    const { data } = await createSecret("to-delete", [key.id]);
    const deleted = await call(`/v1/secrets/${data.id}`, { method: "DELETE", cookie: account.cookie });
    expect(deleted.status).toBe(200);
    expect(db.query("SELECT 1 FROM user_secrets WHERE id = ?").get(data.id)).toBeNull();
    expect(db.query("SELECT 1 FROM user_secret_grants WHERE secret_id = ?").get(data.id)).toBeNull();
    const again = await call(`/v1/secrets/${data.id}`, { method: "DELETE", cookie: account.cookie });
    expect(again.status).toBe(404);
  });

  test("revoking an api key drops its grants", async () => {
    const doomed = await createApiKey(account, "revogada");
    const { data } = await createSecret("granted-then-revoked", [doomed.id]);
    await call(`/v1/api-keys/${doomed.id}`, { method: "DELETE", cookie: account.cookie });
    expect(db.query("SELECT 1 FROM user_secret_grants WHERE api_key_id = ?").get(doomed.id)).toBeNull();
    const list = (await body<SecretView[]>(await call("/v1/secrets", { cookie: account.cookie }))).data;
    expect(list.find((secret) => secret.id === data.id)?.apiKeyIds).toEqual([]);
  });

  test("members without secrets.manage are refused", async () => {
    const member = await joinTeam(account, "Membro");
    const response = await call("/v1/secrets", { cookie: member.cookie });
    expect(response.status).toBe(403);
  });
});

describe("secrets with an api key", () => {
  test("every route refuses api keys with 403", async () => {
    const { data } = await createSecret("key-proof", [key.id]);
    const attempts = [
      call("/v1/secrets", { bearer: key.key }),
      call("/v1/secrets", { method: "POST", bearer: key.key, json: { name: "from-key", value: "x", apiKeyIds: [] } }),
      call(`/v1/secrets/${data.id}`, { method: "PATCH", bearer: key.key, json: { value: "x" } }),
      call(`/v1/secrets/${data.id}`, { method: "DELETE", bearer: key.key }),
    ];
    for (const response of await Promise.all(attempts)) {
      expect(response.status).toBe(403);
      const text = await response.text();
      expect(text).not.toContain(VALUE);
      expect((JSON.parse(text) as { error: { code: string } }).error.code).toBe("FORBIDDEN");
    }
    expect(
      db
        .query("SELECT 1 FROM user_secrets WHERE organization_id = ? AND name = 'from-key'")
        .get(account.organizationId),
    ).toBeNull();
    expect(db.query("SELECT 1 FROM user_secrets WHERE id = ?").get(data.id)).not.toBeNull();
  });
});
