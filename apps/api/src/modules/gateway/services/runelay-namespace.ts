import {
  contextSearchSchema,
  fail,
  memoryImportToolSchema,
  memorySlugSchema,
  memoryWriteSchema,
  ok,
  type Result,
  skillFileSchema,
  skillSlugSchema,
  skillWriteSchema,
} from "@runelay/shared";
import { z } from "zod";
import { RESERVED_SOURCES } from "@/modules/activity/constants/activity.constants";
import { recordToolCall } from "@/modules/activity/repositories/activity.repository";
import { searchContext } from "@/modules/context/services/context.service";
import type { GatewayCaller, ToolFn, ToolSet } from "@/modules/gateway/types/gateway.types";
import { findMemory, importMemoryItems, writeMemory } from "@/modules/memories/services/memory.service";
import { findSkill, findSkillFile, writeSkill, writeSkillFile } from "@/modules/skills/services/skill.service";
import { listSourceViews } from "@/modules/sources/services/source.service";
import { redactView } from "@/modules/sources/utils/redact-config";

export const trackedMethod =
  <S extends z.ZodType>(
    { organizationId, apiKeyId }: GatewayCaller,
    schema: S,
    label: (input: z.infer<S>) => [source: string, tool: string],
    run: (input: z.infer<S>) => Result<unknown> | Promise<Result<unknown>>,
  ): ToolFn =>
  async (args = {}) => {
    const parsed = schema.safeParse(args);
    if (!parsed.success) return fail("INVALID_INPUT", z.prettifyError(parsed.error));
    const [source, tool] = label(parsed.data);
    const startedAt = performance.now();
    const result = await run(parsed.data);
    recordToolCall({
      organizationId,
      apiKeyId,
      source,
      tool,
      ok: !result.error,
      durationMs: performance.now() - startedAt,
    });
    return result;
  };

export const runelayNamespace = (caller: GatewayCaller): ToolSet => {
  const { organizationId } = caller;
  const { runelay, memories, skills } = RESERVED_SOURCES;
  return {
    search_context: trackedMethod(
      caller,
      contextSearchSchema,
      () => [runelay, "search_context"],
      (input) => searchContext(organizationId, input),
    ),
    read_memory: trackedMethod(
      caller,
      z.object({ slug: memorySlugSchema }),
      ({ slug }) => [memories, slug],
      ({ slug }) => findMemory(organizationId, slug),
    ),
    write_memory: trackedMethod(
      caller,
      memoryWriteSchema,
      ({ slug }) => [memories, slug],
      (input) => writeMemory(organizationId, input),
    ),
    import_memory: trackedMethod(
      caller,
      memoryImportToolSchema,
      () => [memories, "import_memory"],
      ({ items }) => ok(importMemoryItems(organizationId, items)),
    ),
    read_skill: trackedMethod(
      caller,
      z.object({ slug: skillSlugSchema }),
      ({ slug }) => [skills, slug],
      ({ slug }) => findSkill(organizationId, slug),
    ),
    read_skill_file: trackedMethod(
      caller,
      z.object({ slug: skillSlugSchema, path: z.string().min(1) }),
      ({ slug }) => [skills, slug],
      ({ slug, path }) => findSkillFile(organizationId, slug, path),
    ),
    write_skill: trackedMethod(
      caller,
      skillWriteSchema,
      ({ slug }) => [skills, slug],
      (input) => writeSkill(organizationId, input),
    ),
    write_skill_file: trackedMethod(
      caller,
      skillFileSchema.extend({ slug: skillSlugSchema }),
      ({ slug }) => [skills, slug],
      ({ slug, ...file }) => writeSkillFile(organizationId, slug, file),
    ),
    list_connections: trackedMethod(
      caller,
      z.object({}),
      () => [runelay, "list_connections"],
      () => {
        const views = listSourceViews(organizationId);
        return views.error ? views : ok(views.data.map(redactView));
      },
    ),
  };
};
