import { beforeAll, expect, test } from "bun:test";
import { db } from "@/db/connection";
import { backfillApiKeyOwners, findApiKeyOwner } from "@/modules/api-keys/repositories/api-key.repository";
import { call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";

let account: TestAccount;

const memory = (slug: string) => ({ slug, name: slug, type: "project", body: "x" });

const dropOwner = (keyId: string) => db.query("DELETE FROM api_key_owners WHERE key_id = ?").run(keyId);

beforeAll(async () => {
  account = await signUp("Backfill Owners");
});

test("a key left without an owner by an upgrade gets the organization owner back", async () => {
  const legacy = await createApiKey(account, "legacy@laptop");
  dropOwner(legacy.id);
  expect(findApiKeyOwner(legacy.id).data).toBeNull();
  const denied = await call("/v1/memories", {
    method: "POST",
    bearer: legacy.key,
    json: memory("backfill-denied"),
  });
  expect(denied.status).toBe(403);

  expect(backfillApiKeyOwners().error).toBeNull();

  expect(findApiKeyOwner(legacy.id).data).toBe(account.userId);
  const allowed = await call("/v1/memories", {
    method: "POST",
    bearer: legacy.key,
    json: memory("backfill-allowed"),
  });
  expect(allowed.status).toBe(201);
});

test("backfill keeps owners that already exist", async () => {
  const owned = await createApiKey(account, "owned@laptop");
  const other = "someone-else";
  db.query("UPDATE api_key_owners SET user_id = ? WHERE key_id = ?").run(other, owned.id);
  backfillApiKeyOwners();
  expect(
    db
      .query<{ userId: string }, [string]>("SELECT user_id AS userId FROM api_key_owners WHERE key_id = ?")
      .get(owned.id)?.userId,
  ).toBe(other);
});
