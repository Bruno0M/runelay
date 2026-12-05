import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { SourceView } from "@runelay/shared";
import { findSource, updateOAuth } from "@/modules/sources/repositories/source.repository";
import { withQueryFaultAsync } from "../../../../test/db-fault-helpers";
import { body, call, signUp, type TestAccount } from "../../../../test/helpers";
import { type FakeMcpServer, startFakeMcp, withEnv } from "../../../../test/sources-helpers";
import { joinTeam } from "../../../../test/team-helpers";

let owner: TestAccount;
let member: TestAccount;
let first: FakeMcpServer;
let second: FakeMcpServer;
const restores: (() => void)[] = [];

const key = (name: string) => ({ organizationId: owner.organizationId, name });

const patch = (account: TestAccount, name: string, json: Record<string, unknown>) =>
  call(`/v1/sources/${name}`, { method: "PATCH", cookie: account.cookie, json });

const create = (account: TestAccount, name: string, url: string, extra: Record<string, unknown> = {}) =>
  call("/v1/sources", {
    method: "POST",
    cookie: account.cookie,
    json: { name, config: { kind: "mcp", url, headers: { "x-token": "secret" } }, ...extra },
  });

const giveTokens = (name: string) =>
  updateOAuth(key(name), {
    tokens: { access_token: "admin-token", token_type: "Bearer", refresh_token: "admin-refresh" },
    client: { client_id: "dcr-client" },
    verifier: "v",
  });

beforeAll(async () => {
  restores.push(withEnv("RUNELAY_ALLOW_PRIVATE_URLS", true));
  first = startFakeMcp();
  second = startFakeMcp();
  owner = await signUp("Credentials Owner");
  member = await joinTeam(owner, "Credentials Member");
});

afterAll(() => {
  for (const restore of restores.reverse()) restore();
  first.stop();
  second.stop();
});

describe("shared source credentials", () => {
  test("a member cannot repoint a shared source, re-run its login or overwrite it by name", async () => {
    expect((await create(owner, "team_mcp", first.mcpUrl)).status).toBe(201);
    giveTokens("team_mcp");
    const moved = await patch(member, "team_mcp", { config: { kind: "mcp", url: second.mcpUrl, headers: {} } });
    expect(moved.status).toBe(403);
    expect((await call("/v1/sources/team_mcp/oauth", { method: "POST", cookie: member.cookie })).status).toBe(403);
    expect((await create(member, "team_mcp", second.mcpUrl)).status).toBe(403);
    const stored = findSource(key("team_mcp")).data;
    expect(stored?.config).toMatchObject({ url: first.mcpUrl, headers: { "x-token": "secret" } });
    expect(stored?.oauth.tokens?.access_token).toBe("admin-token");
    expect((await patch(member, "team_mcp", { enabled: false })).status).toBe(200);
  });

  test("a member cannot rename a shared source to take over its name", async () => {
    expect((await create(owner, "linear_mcp", first.mcpUrl)).status).toBe(201);
    giveTokens("linear_mcp");
    expect((await patch(member, "linear_mcp", { name: "linear_old" })).status).toBe(403);
    expect((await create(member, "linear_mcp", second.mcpUrl)).status).toBe(403);
    expect(findSource(key("linear_mcp")).data?.config).toMatchObject({ url: first.mcpUrl });
    expect(findSource(key("linear_old")).error?.code).toBe("SOURCE_NOT_FOUND");
    expect((await patch(owner, "linear_mcp", { name: "linear_renamed" })).status).toBe(200);
  });

  test("the owner of a private source edits it without admin rights", async () => {
    expect((await create(member, "mine_mcp", first.mcpUrl, { visibility: "private" })).status).toBe(201);
    const moved = await patch(member, "mine_mcp", {
      config: { kind: "mcp", url: second.mcpUrl, headers: { "x-token": "fresh" } },
    });
    expect(moved.status).toBe(200);
  });

  test("changing the url clears tokens, client and verifier and refuses masked secrets", async () => {
    expect((await create(owner, "moving_mcp", first.mcpUrl)).status).toBe(201);
    giveTokens("moving_mcp");
    const masked = await patch(owner, "moving_mcp", {
      config: { kind: "mcp", url: second.mcpUrl, headers: { "x-token": "••••••" } },
    });
    expect(masked.status).toBe(400);
    expect(findSource(key("moving_mcp")).data?.oauth.tokens?.access_token).toBe("admin-token");
    const moved = await patch(owner, "moving_mcp", {
      config: { kind: "mcp", url: second.mcpUrl, headers: { "x-token": "new" } },
    });
    expect(moved.status).toBe(200);
    const { oauth, config } = findSource(key("moving_mcp")).data ?? {};
    expect(oauth?.tokens).toBeUndefined();
    expect(oauth?.client).toBeUndefined();
    expect(oauth?.verifier).toBeUndefined();
    expect(config).toMatchObject({ url: second.mcpUrl, headers: { "x-token": "new" } });
  });

  test("a masked secret on the same url keeps the stored value and never comes back", async () => {
    expect((await create(owner, "kept_mcp", first.mcpUrl)).status).toBe(201);
    giveTokens("kept_mcp");
    const response = await patch(owner, "kept_mcp", {
      config: { kind: "mcp", url: first.mcpUrl, headers: { "x-token": "••••••", extra: "plain" } },
    });
    expect(response.status).toBe(200);
    expect((await body<SourceView>(response)).data.config).toMatchObject({
      headers: { "x-token": "••••••", extra: "••••••" },
    });
    const { oauth, config } = findSource(key("kept_mcp")).data ?? {};
    expect(config).toMatchObject({ headers: { "x-token": "secret", extra: "plain" } });
    expect(oauth?.tokens?.access_token).toBe("admin-token");
  });
  test("a storage failure while clearing the login after a url change is reported", async () => {
    expect((await create(owner, "faulty_mcp", first.mcpUrl)).status).toBe(201);
    giveTokens("faulty_mcp");
    const clearsLogin = (sql: string) => sql.startsWith("UPDATE sources SET oauth");
    const patched = await withQueryFaultAsync(clearsLogin, () =>
      patch(owner, "faulty_mcp", { config: { kind: "mcp", url: second.mcpUrl, headers: { "x-token": "new" } } }),
    );
    expect((await body(patched)).error?.code).toBe("STORAGE_FAILED");
    const importOne = (url: string) =>
      call("/v1/sources/import", {
        method: "POST",
        cookie: owner.cookie,
        json: { sources: [{ name: "offline_mcp", config: { kind: "mcp", url } }] },
      });
    expect((await importOne("http://127.0.0.1:1/mcp")).status).toBe(200);
    const imported = await withQueryFaultAsync(clearsLogin, () => importOne(first.mcpUrl));
    expect((await body(imported)).error?.code).toBe("STORAGE_FAILED");
  });
});
