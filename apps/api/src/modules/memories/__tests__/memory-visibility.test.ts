import { afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { ImportResultView, MemoryListItemView, MemoryView, Page } from "@runelay/shared";
import { db } from "@/db/connection";
import { body, call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { joinTeam, withoutLicense } from "../../../../test/team-helpers";

type Auth = { cookie: string } | { bearer: string };

let owner: TestAccount;
let teammate: TestAccount;
let teammateKey: string;
let ownerKey: string;
let legacyKey: string;
const restores: (() => void)[] = [];

const create = (auth: Auth, slug: string, extra: Record<string, unknown> = {}) =>
  call("/v1/memories", {
    method: "POST",
    ...auth,
    json: { slug, name: slug, type: "project", body: `notes about ${slug}`, ...extra },
  });

const slugs = async (auth: Auth, query = "") =>
  (await body<Page<MemoryListItemView>>(await call(`/v1/memories${query}`, auth))).data.items.map((item) => item.slug);

beforeAll(async () => {
  owner = await signUp("Memory Owner");
  teammate = await joinTeam(owner, "Memory Teammate");
  ownerKey = (await createApiKey(owner, "owner")).key;
  teammateKey = (await createApiKey(teammate, "teammate")).key;
  const legacy = await createApiKey(owner, "legacy");
  db.query("DELETE FROM api_key_owners WHERE key_id = ?").run(legacy.id);
  legacyKey = legacy.key;
  expect((await create({ cookie: owner.cookie }, "team-notes")).status).toBe(201);
  const secret = await create({ cookie: owner.cookie }, "owner-secret", { visibility: "private" });
  expect(secret.status).toBe(201);
  expect((await body<MemoryView>(secret)).data.visibility).toBe("private");
});

afterEach(() => {
  for (const restore of restores.splice(0).reverse()) restore();
});

describe("private memories", () => {
  test("stay out of sight for another member, their key and a legacy key", async () => {
    expect(await slugs({ cookie: owner.cookie })).toEqual(expect.arrayContaining(["team-notes", "owner-secret"]));
    expect(await slugs({ bearer: ownerKey })).toContain("owner-secret");
    for (const auth of [{ cookie: teammate.cookie }, { bearer: teammateKey }, { bearer: legacyKey }]) {
      expect(await slugs(auth)).toEqual(["team-notes"]);
      expect((await call("/v1/memories/owner-secret", auth)).status).toBe(404);
      const patched = await call("/v1/memories/owner-secret", { method: "PATCH", ...auth, json: { body: "hijack" } });
      expect(patched.status).toBe(404);
    }
    const kept = await body<MemoryView>(await call("/v1/memories/owner-secret", { cookie: owner.cookie }));
    expect(kept.data.body).toBe("notes about owner-secret");
  });

  test("filter by visibility", async () => {
    expect(await slugs({ cookie: owner.cookie }, "?visibility=private")).toEqual(["owner-secret"]);
    expect(await slugs({ cookie: owner.cookie }, "?visibility=shared")).toEqual(["team-notes"]);
    expect(await slugs({ cookie: teammate.cookie }, "?visibility=private")).toEqual([]);
  });

  test("a legacy key cannot create private memories", async () => {
    const refused = await create({ bearer: legacyKey }, "legacy-secret", { visibility: "private" });
    expect(refused.status).toBe(403);
    expect((await body(refused)).error?.code).toBe("FORBIDDEN");
    const patched = await call("/v1/memories/team-notes", {
      method: "PATCH",
      bearer: legacyKey,
      json: { visibility: "private" },
    });
    expect(patched.status).toBe(403);
  });

  test("going private needs a license", async () => {
    restores.push(withoutLicense());
    const refused = await create({ cookie: owner.cookie }, "unlicensed", { visibility: "private" });
    expect(refused.status).toBe(402);
    expect((await body(refused)).error?.code).toBe("LICENSE_REQUIRED");
    expect((await create({ cookie: owner.cookie }, "unlicensed-shared")).status).toBe(201);
  });

  test("the owner turns a shared memory private and back", async () => {
    expect((await create({ cookie: owner.cookie }, "toggle")).status).toBe(201);
    const hidden = await call("/v1/memories/toggle", {
      method: "PATCH",
      cookie: owner.cookie,
      json: { visibility: "private" },
    });
    expect((await body<MemoryView>(hidden)).data.visibility).toBe("private");
    expect(await slugs({ cookie: teammate.cookie })).not.toContain("toggle");
    await call("/v1/memories/toggle", { method: "PATCH", cookie: owner.cookie, json: { visibility: "shared" } });
    expect(await slugs({ cookie: teammate.cookie })).toContain("toggle");
  });

  test("an import by another member skips a private memory with the same slug", async () => {
    const response = await call("/v1/memories/import", {
      method: "POST",
      cookie: teammate.cookie,
      json: { memories: [{ slug: "owner-secret", name: "Overwrite", type: "project", body: "overwritten" }] },
    });
    expect((await body<ImportResultView>(response)).data).toMatchObject({ written: 0, skipped: ["owner-secret"] });
    const kept = await body<MemoryView>(await call("/v1/memories/owner-secret", { cookie: owner.cookie }));
    expect(kept.data.body).toBe("notes about owner-secret");
    const own = await call("/v1/memories/import", {
      method: "POST",
      cookie: owner.cookie,
      json: { memories: [{ slug: "owner-secret", name: "Mine", type: "project", body: "updated by owner" }] },
    });
    expect((await body<ImportResultView>(own)).data).toMatchObject({ written: 1, skipped: [] });
  });
});
