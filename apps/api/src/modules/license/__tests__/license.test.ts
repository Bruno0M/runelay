import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { LICENSE_BUY_URL, type LicenseView } from "@runelay/shared";
import { env } from "@/config/env";
import { db } from "@/db/connection";
import { isLicensed, seedInstallKindOnStartup } from "@/modules/license/services/license.service";
import { withQueryFault, withQueryFaultAsync } from "../../../../test/db-fault-helpers";
import { connectGateway, textOf } from "../../../../test/gateway-helpers";
import { body, call, createApiKey, resetDatabase, signUp, type TestAccount } from "../../../../test/helpers";
import { licensePayload, signLicense, TEST_LICENSE_EMAIL } from "../../../../test/license-helpers";
import { withEnv } from "../../../../test/sources-helpers";

let owner: TestAccount;
let member: TestAccount;
let apiKey: string;
const restores: (() => void)[] = [];

const unlicensed = () => {
  restores.push(withEnv("RUNELAY_LICENSE", undefined));
  db.run("DELETE FROM settings");
};

const activate = (key: string, account = owner) =>
  call("/v1/system/license", { method: "POST", cookie: account.cookie, json: { key } });

const mcp = (payload: unknown) =>
  call("/v1/mcp", {
    method: "POST",
    bearer: apiKey,
    headers: { accept: "application/json, text/event-stream", "content-type": "application/json" },
    body: typeof payload === "string" ? payload : JSON.stringify(payload),
  });

beforeAll(async () => {
  resetDatabase();
  owner = await signUp("License Owner");
  member = await signUp("License Member");
  db.query("UPDATE member SET role = 'member' WHERE userId = ?").run(member.userId);
  apiKey = (await createApiKey(owner, "license")).key;
});

afterEach(() => {
  for (const restore of restores.splice(0).reverse()) restore();
  db.run("DELETE FROM settings");
});

afterAll(() => {
  resetDatabase();
});

describe("license status", () => {
  test("reads the key from RUNELAY_LICENSE", async () => {
    const { data } = await body<LicenseView>(await call("/v1/system/license", { cookie: member.cookie }));
    expect(data).toEqual({
      licensed: true,
      email: null,
      issued: "2026-11-29T19:00:00Z",
      source: "env",
      upgradeEligible: false,
      canActivate: false,
    });
  });

  test("shows the email to the instance admin", async () => {
    const { data } = await body<LicenseView>(await call("/v1/system/license", { cookie: owner.cookie }));
    expect(data).toMatchObject({ email: TEST_LICENSE_EMAIL, canActivate: true });
  });

  test("reports an unlicensed server", async () => {
    unlicensed();
    const { data } = await body<LicenseView>(await call("/v1/system/license", { cookie: owner.cookie }));
    expect(data).toEqual({
      licensed: false,
      email: null,
      issued: null,
      source: null,
      upgradeEligible: false,
      canActivate: true,
    });
  });

  test("falls back to the stored key when the env key is invalid", async () => {
    restores.push(withEnv("RUNELAY_LICENSE", "RUNELAY-broken"));
    expect((await activate(await signLicense())).status).toBe(200);
    const { data } = await body<LicenseView>(await call("/v1/system/license", { cookie: owner.cookie }));
    expect(data.source).toBe("db");
  });

  test("requires a session", async () => {
    expect((await call("/v1/system/license")).status).toBe(401);
  });

  test("reports a storage failure", async () => {
    unlicensed();
    const response = await withQueryFaultAsync(
      (sql) => sql.includes("FROM settings"),
      async () => call("/v1/system/license", { cookie: owner.cookie }),
    );
    expect(response.status).toBe(500);
  });
});

describe("license activation", () => {
  test("stores a valid key, ignoring whitespace", async () => {
    unlicensed();
    const key = await signLicense();
    const spaced = `  ${key.slice(0, 20)}\n ${key.slice(20)}  `;
    const response = await activate(spaced);
    expect(response.status).toBe(200);
    const { data } = await body<LicenseView>(response);
    expect(data).toMatchObject({ licensed: true, email: TEST_LICENSE_EMAIL, source: "db" });
    expect(db.query<{ value: string }, []>("SELECT value FROM settings").get()?.value).toBe(key);
    expect((await activate(key)).status).toBe(200);
  });

  test("only the instance admin activates", async () => {
    const response = await activate(await signLicense(), member);
    expect(response.status).toBe(403);
    expect((await body(response)).error?.message).toBe(
      "Só o administrador da instância pode ativar a licença do runelay.",
    );
  });

  test("rejects an empty key", async () => {
    expect((await activate("   ")).status).toBe(400);
  });

  test("rejects keys that are not valid licenses", async () => {
    const valid = await signLicense();
    const [payload, signature] = valid.slice("RUNELAY-".length).split(".");
    const otherSignature = (await signLicense(licensePayload({ id: "other" }))).split(".")[1];
    const invalid = [
      valid.replace("RUNELAY-", "SCRUNNY-"),
      `RUNELAY-${payload}`,
      `RUNELAY-${payload}.${signature}.extra`,
      `RUNELAY-${payload}.${signature?.slice(0, 20)}`,
      `RUNELAY-${payload}!.${signature}`,
      `RUNELAY-.${signature}`,
      `RUNELAY-${payload}.${otherSignature}`,
      await signLicense(licensePayload({ product: "scrunny-pro" })),
      await signLicense(licensePayload({ v: 2 })),
      await signLicense(licensePayload({ email: 42 })),
      await signLicense("not json"),
      await signLicense("null"),
    ];
    for (const key of invalid) {
      const response = await activate(key);
      expect(response.status).toBe(400);
      expect((await body(response)).error?.code).toBe("LICENSE_INVALID");
    }
  });

  test("reports a storage failure while saving", async () => {
    const key = await signLicense(licensePayload({ id: "storage" }));
    const response = await withQueryFaultAsync(
      (sql) => sql.startsWith("INSERT INTO settings"),
      async () => activate(key),
    );
    expect(response.status).toBe(500);
  });
});

describe("gateway gate", () => {
  test("refuses tool calls without a license and points to activation and checkout", async () => {
    unlicensed();
    const gateway = await connectGateway(apiKey);
    const { tools } = await gateway.listTools();
    expect(tools.length).toBeGreaterThan(0);
    const result = await gateway.callTool({ name: "list_connections", arguments: {} });
    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain(`${env.PUBLIC_URL}/license`);
    expect(textOf(result)).toContain(LICENSE_BUY_URL);
    await gateway.close();
  });

  test("refuses every tool call in a batch", async () => {
    unlicensed();
    const response = await mcp([
      { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_connections", arguments: {} } },
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "search_tools", arguments: {} } },
    ]);
    const replies = (await response.json()) as { id: number; result: { isError: boolean } }[];
    expect(replies.map(({ id, result }) => [id, result.isError])).toEqual([
      [1, true],
      [2, true],
    ]);
  });

  test("lets malformed bodies reach the MCP transport", async () => {
    unlicensed();
    const response = await mcp("not json");
    expect(response.status).toBe(400);
  });

  test("allows tool calls once a key is activated", async () => {
    unlicensed();
    expect((await activate(await signLicense())).status).toBe(200);
    const gateway = await connectGateway(apiKey);
    const result = await gateway.callTool({ name: "execute", arguments: { code: "return 1;" } });
    expect(result.isError).toBeFalsy();
    await gateway.close();
  });
});

describe("license storage", () => {
  test("treats an unreadable settings table as unlicensed for the gate", async () => {
    unlicensed();
    const licensed = await withQueryFaultAsync((sql) => sql.includes("FROM settings"), isLicensed);
    expect(licensed).toBe(false);
  });
});

describe("install kind", () => {
  const installKind = () =>
    db.query<{ value: string }, []>("SELECT value FROM settings WHERE key = 'install_kind'").get()?.value ?? null;

  test("marks an install that already has users as legacy and never overwrites it", async () => {
    unlicensed();
    seedInstallKindOnStartup();
    expect(installKind()).toBe("legacy");
    db.run("UPDATE settings SET value = 'new' WHERE key = 'install_kind'");
    seedInstallKindOnStartup();
    expect(installKind()).toBe("new");
  });

  test("offers the upgrade price to legacy installs", async () => {
    unlicensed();
    seedInstallKindOnStartup();
    const { data } = await body<LicenseView>(await call("/v1/system/license", { cookie: owner.cookie }));
    expect(data?.upgradeEligible).toBe(true);
  });

  test("skips seeding when the settings read fails", () => {
    withQueryFault(
      (sql) => sql.includes("FROM settings"),
      () => seedInstallKindOnStartup(),
    );
    expect(installKind()).toBeNull();
  });

  test("reports a storage failure while seeding", () => {
    withQueryFault(
      (sql) => sql.startsWith("INSERT OR IGNORE INTO settings"),
      () => seedInstallKindOnStartup(),
    );
    expect(installKind()).toBeNull();
  });
});
