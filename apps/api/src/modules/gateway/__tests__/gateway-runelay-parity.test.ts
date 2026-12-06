import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { runCode } from "@/modules/gateway/services/execute.service";
import type { GatewayCaller } from "@/modules/gateway/types/gateway.types";
import { connectGateway, textOf } from "../../../../test/gateway-helpers";
import { createApiKey, signUp, type TestAccount } from "../../../../test/helpers";
import { withEnv } from "../../../../test/sources-helpers";
import { joinTeam } from "../../../../test/team-helpers";

type MethodResult<T> = { data: T; error: { code: string; message: string } | null };
type Folder = { id: string; name: string; color: string; parentId: string | null; memoryCount: number };
type MemoryPage = { items: { slug: string; folderId: string | null }[]; total: number; nextCursor: number | null };
type Memory = { slug: string; name: string; type: string; body: string; folderId: string | null; visibility: string };

const restores: (() => void)[] = [];

let owner: TestAccount;
let member: TestAccount;
let ownerCaller: GatewayCaller;
let memberCaller: GatewayCaller;
let ownerKey: string;
let parent: Folder;
let child: Folder;

const run = async <T>(caller: GatewayCaller, code: string, allowWrites = false) => {
  const output = await runCode(caller, code, { allowWrites });
  expect(output.error).toBeNull();
  return output.data?.result as MethodResult<T>;
};

const expectWriteRefused = (result: MethodResult<unknown>) => {
  expect(result).toMatchObject({ data: null, error: { code: "FORBIDDEN" } });
  expect(result.error?.message).toContain("execute_write");
};

const writeMemory = (slug: string, folder?: string) =>
  run(
    ownerCaller,
    `return await runelay.write_memory(${JSON.stringify({ slug, name: slug, body: `notes about ${slug}`, folder })});`,
  );

beforeAll(async () => {
  restores.push(withEnv("RUNELAY_ENABLE_EXECUTE", false));
  owner = await signUp("Parity Owner");
  member = await joinTeam(owner, "Parity Member");
  const key = await createApiKey(owner, "parity");
  const memberKey = await createApiKey(member, "parity-member");
  ownerKey = key.key;
  ownerCaller = { organizationId: owner.organizationId, apiKeyId: key.id, viewerId: owner.userId };
  memberCaller = { organizationId: owner.organizationId, apiKeyId: memberKey.id, viewerId: member.userId };
});

afterAll(() => {
  for (const restore of restores.reverse()) restore();
});

describe("runelay folders", () => {
  test("create_folder is refused inside execute", async () => {
    expectWriteRefused(await run(ownerCaller, `return await runelay.create_folder({ name: "Refused" });`));
    const listed = await run<Folder[]>(ownerCaller, "return await runelay.list_folders();");
    expect(listed.data.map(({ name }) => name)).not.toContain("Refused");
  });

  test("create_folder inside execute_write defaults the color and nests under a parent", async () => {
    const created = await run<Folder>(ownerCaller, `return await runelay.create_folder({ name: "Parity" });`, true);
    expect(created).toMatchObject({ error: null, data: { name: "Parity", color: "blue", parentId: null } });
    parent = created.data;
    const nested = await run<Folder>(
      ownerCaller,
      `return await runelay.create_folder({ name: "Child", color: "green", parentId: ${JSON.stringify(parent.id)} });`,
      true,
    );
    expect(nested).toMatchObject({ error: null, data: { name: "Child", color: "green", parentId: parent.id } });
    child = nested.data;
  });

  test("list_folders returns ids, parents and memory counts", async () => {
    await writeMemory("parity-one", "Parity");
    await writeMemory("parity-two", "Parity");
    await writeMemory("parity-three", parent.id);
    await writeMemory("parity-nested", "Child");
    await writeMemory("parity-loose");
    const listed = await run<Folder[]>(ownerCaller, "return await runelay.list_folders();");
    expect(listed.error).toBeNull();
    expect(listed.data.find(({ id }) => id === parent.id)).toMatchObject({ name: "Parity", memoryCount: 3 });
    expect(listed.data.find(({ id }) => id === child.id)).toMatchObject({ parentId: parent.id, memoryCount: 1 });
  });
});

describe("runelay.list_memories", () => {
  test("pages through a folder resolved by name, subfolders included", async () => {
    const first = await run<MemoryPage>(
      ownerCaller,
      `return await runelay.list_memories({ folder: "parity", limit: 3 });`,
    );
    expect(first.error).toBeNull();
    expect(first.data.total).toBe(4);
    expect(first.data.items).toHaveLength(3);
    expect(first.data.nextCursor).toBe(3);
    const second = await run<MemoryPage>(
      ownerCaller,
      `return await runelay.list_memories({ folder: "Parity", limit: 3, cursor: ${first.data.nextCursor} });`,
    );
    expect(second.data.items).toHaveLength(1);
    expect(second.data.nextCursor).toBeNull();
    const slugs = [...first.data.items, ...second.data.items].map(({ slug }) => slug).sort();
    expect(slugs).toEqual(["parity-nested", "parity-one", "parity-three", "parity-two"]);
  });

  test("accepts a folder id, unfiled memories and the other filters", async () => {
    const byId = await run<MemoryPage>(
      ownerCaller,
      `return await runelay.list_memories({ folder: ${JSON.stringify(child.id)} });`,
    );
    expect(byId.data.items.map(({ slug }) => slug)).toEqual(["parity-nested"]);
    const unfiled = await run<MemoryPage>(ownerCaller, `return await runelay.list_memories({ folder: "none" });`);
    expect(unfiled.data.items.map(({ slug }) => slug)).toContain("parity-loose");
    expect(unfiled.data.items.every(({ folderId }) => folderId === null)).toBe(true);
    const pinned = await run<MemoryPage>(ownerCaller, "return await runelay.list_memories({ pinned: true });");
    expect(pinned.data.total).toBe(0);
  });

  test("reports a missing folder and rejects a limit above the REST maximum", async () => {
    const missing = await run(ownerCaller, `return await runelay.list_memories({ folder: "Ghost" });`);
    expect(missing).toMatchObject({ data: null, error: { code: "MEMORY_FOLDER_NOT_FOUND" } });
    const tooMany = await run(ownerCaller, "return await runelay.list_memories({ limit: 101 });");
    expect(tooMany).toMatchObject({ data: null, error: { code: "INVALID_INPUT" } });
  });
});

describe("runelay.update_memory", () => {
  test("is refused inside execute", async () => {
    expectWriteRefused(
      await run(ownerCaller, `return await runelay.update_memory({ slug: "parity-one", name: "Renamed" });`),
    );
  });

  test("changes metadata and folder without the body", async () => {
    const updated = await run<Memory>(
      ownerCaller,
      `return await runelay.update_memory({ slug: "parity-one", name: "Renamed", type: "reference", folder: "Child" });`,
      true,
    );
    expect(updated).toMatchObject({
      error: null,
      data: {
        slug: "parity-one",
        name: "Renamed",
        type: "reference",
        folderId: child.id,
        body: "notes about parity-one",
      },
    });
    const unfiled = await run<Memory>(
      ownerCaller,
      `return await runelay.update_memory({ slug: "parity-one", folderId: null });`,
      true,
    );
    expect(unfiled.data.folderId).toBeNull();
  });

  test("moves and shares many memories at once with slugs", async () => {
    const moved = await run<{ updated: number }>(
      ownerCaller,
      `return await runelay.update_memory({ slugs: ["parity-one", "parity-loose"], folder: "Parity", visibility: "shared" });`,
      true,
    );
    expect(moved).toEqual({ data: { updated: 2 }, error: null });
    const read = await run<Memory>(ownerCaller, `return await runelay.read_memory({ slug: "parity-loose" });`);
    expect(read.data.folderId).toBe(parent.id);
  });

  test("rejects metadata with slugs and requires slug or slugs", async () => {
    const withName = await run(
      ownerCaller,
      `return await runelay.update_memory({ slugs: ["parity-one"], name: "Nope" });`,
      true,
    );
    expect(withName).toMatchObject({ data: null, error: { code: "INVALID_INPUT" } });
    const empty = await run(ownerCaller, `return await runelay.update_memory({ name: "Nope" });`, true);
    expect(empty).toMatchObject({ data: null, error: { code: "INVALID_INPUT" } });
    const nothing = await run(ownerCaller, `return await runelay.update_memory({ slug: "parity-one" });`, true);
    expect(nothing).toMatchObject({ data: null, error: { code: "INVALID_INPUT" } });
  });

  test("needs memories.delete to make a shared memory private", async () => {
    const single = await run(
      memberCaller,
      `return await runelay.update_memory({ slug: "parity-two", visibility: "private" });`,
      true,
    );
    expect(single).toMatchObject({ data: null, error: { code: "FORBIDDEN" } });
    const read = await run<Memory>(ownerCaller, `return await runelay.read_memory({ slug: "parity-two" });`);
    expect(read.data.visibility).toBe("shared");
  });
});

describe("runelay.list_memory_versions", () => {
  test("lists earlier contents newest first", async () => {
    await run(ownerCaller, `return await runelay.write_memory({ slug: "parity-two", body: "second draft" });`);
    const versions = await run<{ id: number; body: string }[]>(
      ownerCaller,
      `return await runelay.list_memory_versions({ slug: "parity-two" });`,
    );
    expect(versions.error).toBeNull();
    expect(versions.data[0]?.body).toBe("notes about parity-two");
  });
});

describe("runelay deletes", () => {
  test("delete_memory and delete_skill are refused inside execute", async () => {
    expectWriteRefused(await run(ownerCaller, `return await runelay.delete_memory({ slug: "parity-three" });`));
    await run(ownerCaller, `return await runelay.write_skill({ slug: "parity-skill", body: "# Steps" });`);
    expectWriteRefused(await run(ownerCaller, `return await runelay.delete_skill({ slug: "parity-skill" });`));
    const read = await run(ownerCaller, `return await runelay.read_memory({ slug: "parity-three" });`);
    expect(read.error).toBeNull();
  });

  test("need memories.delete and skills.delete", async () => {
    const memory = await run(memberCaller, `return await runelay.delete_memory({ slug: "parity-three" });`, true);
    expect(memory).toMatchObject({ data: null, error: { code: "FORBIDDEN" } });
    const skill = await run(memberCaller, `return await runelay.delete_skill({ slug: "parity-skill" });`, true);
    expect(skill).toMatchObject({ data: null, error: { code: "FORBIDDEN" } });
  });

  test("delete inside execute_write", async () => {
    const memory = await run(ownerCaller, `return await runelay.delete_memory({ slug: "parity-three" });`, true);
    expect(memory).toEqual({ data: null, error: null });
    const gone = await run(ownerCaller, `return await runelay.read_memory({ slug: "parity-three" });`);
    expect(gone).toMatchObject({ data: null, error: { code: "MEMORY_NOT_FOUND" } });
    const skill = await run(ownerCaller, `return await runelay.delete_skill({ slug: "parity-skill" });`, true);
    expect(skill).toEqual({ data: null, error: null });
    const missing = await run(ownerCaller, `return await runelay.read_skill({ slug: "parity-skill" });`);
    expect(missing).toMatchObject({ data: null, error: { code: "SKILL_NOT_FOUND" } });
  });
});

describe("runelay.import_memory", () => {
  test("keeps folder and visibility of each item", async () => {
    const imported = await run<{ created: number; failed: number }>(
      ownerCaller,
      `return await runelay.import_memory({ items: [
        { slug: "parity-imported", body: "imported", folder: "Child", visibility: "private" },
        { slug: "parity-imported-id", body: "imported by id", folderId: ${JSON.stringify(parent.id)} },
      ] });`,
    );
    expect(imported.data).toMatchObject({ created: 2, failed: 0 });
    const [byName, byId] = await Promise.all(
      ["parity-imported", "parity-imported-id"].map((slug) =>
        run<Memory>(ownerCaller, `return await runelay.read_memory({ slug: ${JSON.stringify(slug)} });`),
      ),
    );
    expect(byName?.data).toMatchObject({ folderId: child.id, visibility: "private" });
    expect(byId?.data).toMatchObject({ folderId: parent.id, visibility: "shared" });
  });

  test("rejects an unknown visibility", async () => {
    const result = await run(
      ownerCaller,
      `return await runelay.import_memory({ items: [{ slug: "parity-bad", body: "x", visibility: "public" }] });`,
    );
    expect(result).toMatchObject({ data: null, error: { code: "INVALID_INPUT" } });
  });
});

describe("runelay declarations", () => {
  test("describe every new method and the full read_memory shape", async () => {
    const types = await run<{ types: string }>(ownerCaller, `return await codemode.describe({ path: "runelay" });`);
    for (const method of [
      "list_memories(",
      "update_memory(",
      "delete_memory(",
      "list_memory_versions(",
      "list_folders(",
      "create_folder(",
      "delete_skill(",
    ]) {
      expect(types.data.types).toContain(method);
    }
    expect(types.data.types).toContain("brokenLinks: string[]");
    expect(types.data.types).toContain("folder: string | null; updatedAt: string");
  });
});

describe("direct tools without execute", () => {
  let client: Client;

  const callTool = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await client.callTool({ name, arguments: args });
    return { isError: result.isError === true, json: () => JSON.parse(textOf(result)) as unknown };
  };

  beforeAll(async () => {
    client = await connectGateway(ownerKey);
  });

  afterAll(async () => {
    await client.close();
  });

  test("registers the new tools with destructive annotations on deletes", async () => {
    const { tools } = await client.listTools();
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    for (const name of [
      "list_memories",
      "update_memory",
      "delete_memory",
      "list_memory_versions",
      "list_folders",
      "create_folder",
      "delete_skill",
    ]) {
      expect(byName.has(name)).toBe(true);
    }
    expect(byName.get("delete_memory")?.annotations).toMatchObject({ destructiveHint: true });
    expect(byName.get("delete_skill")?.annotations).toMatchObject({ destructiveHint: true });
    expect(byName.get("list_memories")?.annotations).toMatchObject({ readOnlyHint: true });
  });

  test("runs the operations directly", async () => {
    const folder = await callTool("create_folder", { name: "Direct" });
    expect(folder.json()).toMatchObject({ name: "Direct", color: "blue" });
    const updated = await callTool("update_memory", { slug: "parity-two", folder: "Direct" });
    expect(updated.isError).toBe(false);
    const page = await callTool("list_memories", { folder: "Direct" });
    expect(page.json()).toMatchObject({ total: 1, nextCursor: null, items: [{ slug: "parity-two" }] });
    const folders = await callTool("list_folders");
    expect((folders.json() as Folder[]).map(({ name }) => name)).toContain("Direct");
    const versions = await callTool("list_memory_versions", { slug: "parity-two" });
    expect((versions.json() as unknown[]).length).toBeGreaterThan(0);
    const deleted = await callTool("delete_memory", { slug: "parity-two" });
    expect(deleted.isError).toBe(false);
    const missing = await callTool("delete_skill", { slug: "ghost-skill" });
    expect(missing.isError).toBe(true);
  });
});
