import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  contextSearchSchema,
  MEMORY_IMPORT_TOOL_LIMIT,
  memorySlugSchema,
  memoryWriteSchema,
  ok,
  type Result,
  skillFileSchema,
  skillSlugSchema,
  skillWriteSchema,
  type TeamPermission,
} from "@runelay/shared";
import { z } from "zod";
import { env } from "@/config/env";
import { RESERVED_SOURCES } from "@/modules/activity/constants/activity.constants";
import { recordToolCall } from "@/modules/activity/repositories/activity.repository";
import { findTool } from "@/modules/connectors/services/connection.service";
import { pinnedInstructions, searchContext } from "@/modules/context/services/context.service";
import {
  GATEWAY_INFO,
  GATEWAY_INSTRUCTIONS,
  GATEWAY_INSTRUCTIONS_MAX_CHARS,
  TOOL_DESCRIPTIONS,
} from "@/modules/gateway/constants/gateway.constants";
import { toToolResponse } from "@/modules/gateway/mcp/tool-response";
import { runCode } from "@/modules/gateway/services/execute.service";
import { searchTools } from "@/modules/gateway/services/search.service";
import { callTrackedTool } from "@/modules/gateway/services/tool-call.service";
import type { GatewayCaller } from "@/modules/gateway/types/gateway.types";
import { findMemory, importMemoryItems, writeMemory } from "@/modules/memories/services/memory.service";
import { ensurePermission } from "@/modules/organizations/services/permission.service";
import { findSkill, findSkillFile, writeSkill, writeSkillFile } from "@/modules/skills/services/skill.service";
import { listSourceViews } from "@/modules/sources/services/source.service";
import { redactView } from "@/modules/sources/utils/redact-config";
import { allowVisibility } from "@/shared/utils/visibility";

export const createGatewayServer = (caller: GatewayCaller) => {
  const { organizationId, viewerId } = caller;
  const pinned = pinnedInstructions(
    organizationId,
    GATEWAY_INSTRUCTIONS_MAX_CHARS - GATEWAY_INSTRUCTIONS.length - 2,
    viewerId,
  );
  const instructions = [GATEWAY_INSTRUCTIONS, pinned.data ?? ""].filter(Boolean).join("\n\n");
  const server = new McpServer(GATEWAY_INFO, { instructions });
  const permitted = <T>(permission: TeamPermission, run: () => Result<T>): Result<T> => {
    const allowed = ensurePermission(organizationId, viewerId, permission);
    return allowed.error ? allowed : run();
  };
  const track = async (source: string, tool: string, run: () => CallToolResult | Promise<CallToolResult>) => {
    const startedAt = performance.now();
    const response = await run();
    recordToolCall({
      organizationId,
      apiKeyId: caller.apiKeyId,
      source,
      tool,
      ok: !response.isError,
      durationMs: performance.now() - startedAt,
    });
    return response;
  };

  server.registerTool("list_connections", { description: TOOL_DESCRIPTIONS.listConnections, inputSchema: {} }, () =>
    track(RESERVED_SOURCES.runelay, "list_connections", () => {
      const views = listSourceViews(organizationId, undefined, viewerId);
      return toToolResponse(views.error ? views : ok(views.data.map(redactView)));
    }),
  );

  server.registerTool(
    "search_tools",
    {
      description: TOOL_DESCRIPTIONS.searchTools,
      inputSchema: {
        query: z.string().optional(),
        source: z.string().optional(),
        limit: z.number().int().positive().optional(),
      },
    },
    (input) =>
      track(RESERVED_SOURCES.runelay, "search_tools", async () =>
        toToolResponse(await searchTools(organizationId, input, viewerId)),
      ),
  );

  server.registerTool(
    "call_tool",
    {
      description: TOOL_DESCRIPTIONS.callTool,
      inputSchema: { name: z.string(), args: z.record(z.string(), z.unknown()).optional() },
    },
    async ({ name, args }) => {
      const tool = await findTool(organizationId, name, viewerId);
      if (tool.error) return toToolResponse(tool);
      return toToolResponse(await callTrackedTool(caller, tool.data, args ?? {}));
    },
  );

  if (env.RUNELAY_ENABLE_EXECUTE) {
    server.registerTool(
      "execute",
      { description: TOOL_DESCRIPTIONS.execute, inputSchema: { code: z.string() } },
      async ({ code }) => toToolResponse(await runCode(caller, code)),
    );
  }

  server.registerTool(
    "search_context",
    { description: TOOL_DESCRIPTIONS.searchContext, inputSchema: contextSearchSchema.shape },
    (input) =>
      track(RESERVED_SOURCES.runelay, "search_context", () =>
        toToolResponse(searchContext(organizationId, input, viewerId)),
      ),
  );

  server.registerTool(
    "read_memory",
    { description: TOOL_DESCRIPTIONS.readMemory, inputSchema: { slug: memorySlugSchema } },
    ({ slug }) =>
      track(RESERVED_SOURCES.memories, slug, () => toToolResponse(findMemory(organizationId, slug, viewerId))),
  );

  server.registerTool(
    "write_memory",
    {
      description: TOOL_DESCRIPTIONS.writeMemory,
      inputSchema: memoryWriteSchema.shape,
    },
    (input) =>
      track(RESERVED_SOURCES.memories, input.slug, async () => {
        const allowed = await allowVisibility(input.visibility, viewerId);
        if (allowed.error) return toToolResponse(allowed);
        return toToolResponse(
          permitted("memories.write", () => writeMemory(organizationId, input, undefined, viewerId)),
        );
      }),
  );

  server.registerTool(
    "import_memory",
    {
      description: TOOL_DESCRIPTIONS.importMemory,
      inputSchema: {
        items: z
          .array(
            z.object({
              slug: z.string(),
              body: z.string(),
              name: z.string().optional(),
              description: z.string().optional(),
              type: z.string().optional(),
              createdAt: z.string().optional(),
            }),
          )
          .min(1)
          .max(MEMORY_IMPORT_TOOL_LIMIT),
      },
    },
    ({ items }) =>
      track(RESERVED_SOURCES.memories, "import_memory", () =>
        toToolResponse(permitted("memories.write", () => ok(importMemoryItems(organizationId, items, viewerId)))),
      ),
  );

  server.registerTool(
    "read_skill",
    { description: TOOL_DESCRIPTIONS.readSkill, inputSchema: { slug: skillSlugSchema } },
    ({ slug }) => track(RESERVED_SOURCES.skills, slug, () => toToolResponse(findSkill(organizationId, slug, viewerId))),
  );

  server.registerTool(
    "read_skill_file",
    { description: TOOL_DESCRIPTIONS.readSkillFile, inputSchema: { slug: skillSlugSchema, path: z.string().min(1) } },
    ({ slug, path }) =>
      track(RESERVED_SOURCES.skills, slug, () => toToolResponse(findSkillFile(organizationId, slug, path, viewerId))),
  );

  server.registerTool(
    "write_skill",
    { description: TOOL_DESCRIPTIONS.writeSkill, inputSchema: skillWriteSchema.shape },
    (input) =>
      track(RESERVED_SOURCES.skills, input.slug, async () => {
        const allowed = await allowVisibility(input.visibility, viewerId);
        if (allowed.error) return toToolResponse(allowed);
        return toToolResponse(permitted("skills.write", () => writeSkill(organizationId, input, viewerId)));
      }),
  );

  server.registerTool(
    "write_skill_file",
    {
      description: TOOL_DESCRIPTIONS.writeSkillFile,
      inputSchema: { slug: skillSlugSchema, ...skillFileSchema.shape },
    },
    ({ slug, ...file }) =>
      track(RESERVED_SOURCES.skills, slug, () =>
        toToolResponse(permitted("skills.write", () => writeSkillFile(organizationId, slug, file, viewerId))),
      ),
  );

  return server;
};
