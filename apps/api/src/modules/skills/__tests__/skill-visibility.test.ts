import { afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { ImportResultView, Page, SkillListItemView, SkillView } from "@runelay/shared";
import { db } from "@/db/connection";
import { body, call, createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { joinTeam, withoutLicense } from "../../../../test/team-helpers";

type Auth = { cookie: string } | { bearer: string };

let owner: TestAccount;
let teammate: TestAccount;
let teammateKey: string;
let legacyKey: string;
const restores: (() => void)[] = [];

const create = (auth: Auth, slug: string, extra: Record<string, unknown> = {}) =>
  call("/v1/skills", { method: "POST", ...auth, json: { slug, name: slug, body: `steps for ${slug}`, ...extra } });

const slugs = async (auth: Auth, query = "") =>
  (await body<Page<SkillListItemView>>(await call(`/v1/skills${query}`, auth))).data.items.map((item) => item.slug);

beforeAll(async () => {
  owner = await signUp("Skill Owner");
  teammate = await joinTeam(owner, "Skill Teammate");
  teammateKey = (await createApiKey(teammate, "teammate")).key;
  const legacy = await createApiKey(owner, "legacy");
  db.query("DELETE FROM api_key_owners WHERE key_id = ?").run(legacy.id);
  legacyKey = legacy.key;
  expect((await create({ cookie: owner.cookie }, "team-flow")).status).toBe(201);
  const secret = await create({ cookie: owner.cookie }, "owner-flow", {
    visibility: "private",
    files: [{ path: "run.sh", content: "echo hi" }],
  });
  expect((await body<SkillView>(secret)).data.visibility).toBe("private");
});

afterEach(() => {
  for (const restore of restores.splice(0).reverse()) restore();
});

describe("private skills", () => {
  test("stay out of sight for another member, their key and a legacy key", async () => {
    expect(await slugs({ cookie: owner.cookie })).toEqual(expect.arrayContaining(["team-flow", "owner-flow"]));
    for (const [auth, deleteStatus] of [
      [{ cookie: teammate.cookie }, 403],
      [{ bearer: teammateKey }, 403],
      [{ bearer: legacyKey }, 404],
    ] as const) {
      expect(await slugs(auth)).toEqual(["team-flow"]);
      expect((await call("/v1/skills/owner-flow", auth)).status).toBe(404);
      expect((await call("/v1/skills/owner-flow/files?path=run.sh", auth)).status).toBe(404);
      expect((await call("/v1/skills/owner-flow", { method: "DELETE", ...auth })).status).toBe(deleteStatus);
    }
    expect((await call("/v1/skills/owner-flow", { cookie: owner.cookie })).status).toBe(200);
  });

  test("filter by visibility", async () => {
    expect(await slugs({ cookie: owner.cookie }, "?visibility=private")).toEqual(["owner-flow"]);
    expect(await slugs({ cookie: owner.cookie }, "?visibility=shared")).toEqual(["team-flow"]);
  });

  test("a legacy key cannot create private skills and private needs a license", async () => {
    const refused = await create({ bearer: legacyKey }, "legacy-flow", { visibility: "private" });
    expect(refused.status).toBe(403);
    restores.push(withoutLicense());
    const unlicensed = await call("/v1/skills/team-flow", {
      method: "PATCH",
      cookie: owner.cookie,
      json: { visibility: "private" },
    });
    expect(unlicensed.status).toBe(402);
    expect((await body(unlicensed)).error?.code).toBe("LICENSE_REQUIRED");
  });

  test("the owner turns a shared skill private and back", async () => {
    const hidden = await call("/v1/skills/team-flow", {
      method: "PATCH",
      cookie: owner.cookie,
      json: { visibility: "private" },
    });
    expect((await body<SkillView>(hidden)).data.visibility).toBe("private");
    expect(await slugs({ cookie: teammate.cookie })).not.toContain("team-flow");
    await call("/v1/skills/team-flow", { method: "PATCH", cookie: owner.cookie, json: { visibility: "shared" } });
    expect(await slugs({ cookie: teammate.cookie })).toContain("team-flow");
  });

  test("an import by another member skips a private skill with the same slug", async () => {
    const response = await call("/v1/skills/import", {
      method: "POST",
      cookie: teammate.cookie,
      json: { skills: [{ slug: "owner-flow", name: "Overwrite", body: "overwritten" }] },
    });
    expect((await body<ImportResultView>(response)).data).toMatchObject({ written: 0, skipped: ["owner-flow"] });
    const kept = await body<SkillView>(await call("/v1/skills/owner-flow", { cookie: owner.cookie }));
    expect(kept.data.body).toBe("steps for owner-flow");
  });
});
