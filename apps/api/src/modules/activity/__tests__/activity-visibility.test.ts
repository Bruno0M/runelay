import { beforeAll, expect, test } from "bun:test";
import type { ActivityCallView, ActivitySummaryView, Page } from "@runelay/shared";
import { recordToolCall } from "@/modules/activity/repositories/activity.repository";
import { updateSourceOwner, upsertSource } from "@/modules/sources/repositories/source.repository";
import { body, call, signUp, type TestAccount } from "../../../../test/helpers";
import { joinTeam } from "../../../../test/team-helpers";

let owner: TestAccount;
let teammate: TestAccount;

const seed = (source: string, tool: string) =>
  recordToolCall({ organizationId: owner.organizationId, apiKeyId: null, source, tool, ok: true, durationMs: 1 });

const createMemory = (slug: string, visibility: "shared" | "private") =>
  call("/v1/memories", {
    method: "POST",
    cookie: owner.cookie,
    json: { slug, name: slug, type: "project", body: `body of ${slug}`, visibility },
  });

const namesIn = async (account: TestAccount) => {
  const summary = await body<ActivitySummaryView>(
    await call("/v1/activity/summary?days=7", { cookie: account.cookie }),
  );
  const calls = await body<Page<ActivityCallView>>(
    await call("/v1/activity/calls?limit=50", { cookie: account.cookie }),
  );
  const { bySource, topTools, recentMemories } = summary.data;
  return [
    ...bySource.map(({ name }) => name),
    ...topTools.map(({ name }) => name),
    ...recentMemories.map(({ name }) => name),
    ...calls.data.items.map(({ source, tool }) => `${source}.${tool}`),
  ].join(" ");
};

beforeAll(async () => {
  owner = await signUp("Activity Private Owner");
  teammate = await joinTeam(owner, "Activity Private Teammate");
  expect((await createMemory("demissao-joao", "private")).status).toBe(201);
  expect((await createMemory("team-notes", "shared")).status).toBe(201);
  upsertSource(owner.organizationId, { name: "gmail_owner", config: { kind: "google", services: ["gmail"] } });
  updateSourceOwner({ organizationId: owner.organizationId, name: "gmail_owner" }, owner.userId);
  upsertSource(owner.organizationId, { name: "linear", config: { kind: "google", services: ["docs"] } });
  seed("memories", "demissao-joao");
  seed("memories", "team-notes");
  seed("gmail_owner", "send_email");
  seed("linear", "search");
});

test("activity hides other users' private memories and connections", async () => {
  const seenByTeammate = await namesIn(teammate);
  expect(seenByTeammate).not.toContain("demissao-joao");
  expect(seenByTeammate).not.toContain("gmail_owner");
  expect(seenByTeammate).toContain("team-notes");
  expect(seenByTeammate).toContain("linear");
  const seenByOwner = await namesIn(owner);
  expect(seenByOwner).toContain("demissao-joao");
  expect(seenByOwner).toContain("gmail_owner");
});
