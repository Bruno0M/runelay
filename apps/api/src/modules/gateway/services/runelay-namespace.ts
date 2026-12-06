import {
  contextSearchSchema,
  fail,
  memoryImportToolSchema,
  memorySlugSchema,
  memoryWriteSchema,
  ok,
  type Result,
  readSecretSchema,
  skillFileSchema,
  skillSlugSchema,
  skillWriteSchema,
  type TeamPermission,
  type Visibility,
} from "@runelay/shared";
import { z } from "zod";
import { RESERVED_SOURCES } from "@/modules/activity/constants/activity.constants";
import { recordToolCall } from "@/modules/activity/repositories/activity.repository";
import { searchContext } from "@/modules/context/services/context.service";
import { CODEMODE_MESSAGES, LIST_SECRETS_TOOL, READ_SECRET_TOOL } from "@/modules/gateway/constants/codemode.constants";
import type { GatewayCaller, ToolFn, ToolSet } from "@/modules/gateway/types/gateway.types";
import { findMemory, importMemoryItems, writeMemory } from "@/modules/memories/services/memory.service";
import { ensurePermission } from "@/modules/organizations/services/permission.service";
import { listGrantedSecrets, readGrantedSecret } from "@/modules/secrets/services/secret.service";
import { findSkill, findSkillFile, writeSkill, writeSkillFile } from "@/modules/skills/services/skill.service";
import { listSourceViews } from "@/modules/sources/services/source.service";
import { redactView } from "@/modules/sources/utils/redact-config";
import { allowVisibility } from "@/shared/utils/visibility";

export const permitted = <T>(
  { organizationId, viewerId }: GatewayCaller,
  permission: TeamPermission,
  run: () => Result<T>,
): Result<T> => {
  const allowed = ensurePermission(organizationId, viewerId, permission);
  return allowed.error ? allowed : run();
};

export const permittedWrite = async <T>(
  caller: GatewayCaller,
  permission: TeamPermission,
  visibility: Visibility | undefined,
  run: () => Result<T>,
): Promise<Result<T>> => {
  const allowed = await allowVisibility(visibility, caller.viewerId);
  return allowed.error ? allowed : permitted(caller, permission, run);
};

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

const readSecret = ({ organizationId, apiKeyId }: GatewayCaller, name: string, allowWrites: boolean) => {
  if (!allowWrites) return fail("FORBIDDEN", CODEMODE_MESSAGES.secretNeedsApproval);
  if (!apiKeyId) return fail("FORBIDDEN", CODEMODE_MESSAGES.secretNeedsKey);
  const secret = readGrantedSecret(organizationId, apiKeyId, name);
  if (secret.error) return secret;
  return secret.data ? ok(secret.data) : fail("FORBIDDEN", CODEMODE_MESSAGES.secretNotGranted(name));
};

const listSecrets = ({ organizationId, apiKeyId }: GatewayCaller) =>
  apiKeyId ? listGrantedSecrets(organizationId, apiKeyId) : fail("FORBIDDEN", CODEMODE_MESSAGES.secretListNeedsKey);

export const runelayNamespace = (
  caller: GatewayCaller,
  { allowWrites = false }: { allowWrites?: boolean } = {},
): ToolSet => {
  const { organizationId, viewerId } = caller;
  const { runelay, memories, skills } = RESERVED_SOURCES;
  return {
    search_context: trackedMethod(
      caller,
      contextSearchSchema,
      () => [runelay, "search_context"],
      (input) => searchContext(organizationId, input, viewerId),
    ),
    read_memory: trackedMethod(
      caller,
      z.object({ slug: memorySlugSchema }),
      ({ slug }) => [memories, slug],
      ({ slug }) => findMemory(organizationId, slug, viewerId),
    ),
    write_memory: trackedMethod(
      caller,
      memoryWriteSchema,
      ({ slug }) => [memories, slug],
      (input) =>
        permittedWrite(caller, "memories.write", input.visibility, () =>
          writeMemory(organizationId, input, undefined, viewerId),
        ),
    ),
    import_memory: trackedMethod(
      caller,
      memoryImportToolSchema,
      () => [memories, "import_memory"],
      ({ items }) => permitted(caller, "memories.write", () => ok(importMemoryItems(organizationId, items, viewerId))),
    ),
    read_skill: trackedMethod(
      caller,
      z.object({ slug: skillSlugSchema }),
      ({ slug }) => [skills, slug],
      ({ slug }) => findSkill(organizationId, slug, viewerId),
    ),
    read_skill_file: trackedMethod(
      caller,
      z.object({ slug: skillSlugSchema, path: z.string().min(1) }),
      ({ slug }) => [skills, slug],
      ({ slug, path }) => findSkillFile(organizationId, slug, path, viewerId),
    ),
    write_skill: trackedMethod(
      caller,
      skillWriteSchema,
      ({ slug }) => [skills, slug],
      (input) =>
        permittedWrite(caller, "skills.write", input.visibility, () => writeSkill(organizationId, input, viewerId)),
    ),
    write_skill_file: trackedMethod(
      caller,
      skillFileSchema.extend({ slug: skillSlugSchema }),
      ({ slug }) => [skills, slug],
      ({ slug, ...file }) =>
        permitted(caller, "skills.write", () => writeSkillFile(organizationId, slug, file, viewerId)),
    ),
    read_secret: trackedMethod(
      caller,
      readSecretSchema,
      ({ name }) => [runelay, `${READ_SECRET_TOOL}:${name}`],
      ({ name }) => readSecret(caller, name, allowWrites),
    ),
    list_secrets: trackedMethod(
      caller,
      z.object({}),
      () => [runelay, LIST_SECRETS_TOOL],
      () => listSecrets(caller),
    ),
    list_connections: trackedMethod(
      caller,
      z.object({}),
      () => [runelay, "list_connections"],
      () => {
        const views = listSourceViews(organizationId, undefined, viewerId);
        return views.error ? views : ok(views.data.map(redactView));
      },
    ),
  };
};
