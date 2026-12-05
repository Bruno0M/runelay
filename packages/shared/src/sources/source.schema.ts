import { z } from "zod";
import { memorySlugSchema } from "../memories/memory.schema";
import { skillSlugSchema } from "../skills/skill.schema";
import { visibilitySchema } from "../visibility/visibility.schema";

const RESERVED_SOURCE_NAMES = ["summary", "import", "reconnect"];

const stringMap = z.record(z.string(), z.string()).default({});

export const sourceStatusSchema = z.enum(["idle", "ok", "error", "needs_auth"]);

export const mcpRemoteConfigSchema = z.object({
  kind: z.literal("mcp"),
  url: z.url(),
  headers: stringMap,
});

export const stdioConfigSchema = z.object({
  kind: z.literal("stdio"),
  command: z.string().min(1),
  args: z.array(z.string()).default([]),
  env: stringMap,
});

export const openApiConfigSchema = z.object({
  kind: z.literal("openapi"),
  spec: z.string().min(1),
  baseUrl: z.url().nullable().default(null),
  headers: stringMap,
  query: stringMap,
});

export const googleServiceSchema = z.enum(["calendar", "docs", "sheets", "slides", "drive", "gmail", "forms", "meet"]);

export const googleServicesSchema = z.array(googleServiceSchema).min(1, "Escolha pelo menos um serviço do Google");

export const googleConfigSchema = z.object({
  kind: z.literal("google"),
  services: googleServicesSchema,
});

export const sourceConfigSchema = z.discriminatedUnion("kind", [
  mcpRemoteConfigSchema,
  stdioConfigSchema,
  openApiConfigSchema,
  googleConfigSchema,
]);

export const sourceNameSchema = z
  .string()
  .trim()
  .min(1)
  .transform((name) =>
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, ""),
  )
  .pipe(
    z
      .string()
      .min(1, "Nome precisa ter letras ou números")
      .refine((name) => !RESERVED_SOURCE_NAMES.includes(name), "Esse nome é reservado"),
  );

export const addSourceAccountSchema = z.object({ name: sourceNameSchema });

export const oauthClientSchema = z.object({
  clientId: z.string().trim().min(1).max(500),
  clientSecret: z.string().trim().min(1).max(20_000).optional(),
  scopes: z.array(z.string().trim().min(1).max(500)).max(100).optional(),
});

export const createSourceSchema = z.object({
  name: sourceNameSchema,
  config: sourceConfigSchema,
  oauthClient: oauthClientSchema.optional(),
  visibility: visibilitySchema.optional(),
});

export const updateSourceSchema = z
  .object({
    name: sourceNameSchema.optional(),
    config: sourceConfigSchema.optional(),
    enabled: z.boolean().optional(),
    oauthClient: oauthClientSchema.nullable().optional(),
    visibility: visibilitySchema.optional(),
  })
  .refine(
    (body) =>
      body.name !== undefined ||
      body.config !== undefined ||
      body.enabled !== undefined ||
      body.oauthClient !== undefined ||
      body.visibility !== undefined,
    "Envie name, config, enabled, oauthClient ou visibility",
  );

export const importedOAuthSchema = z
  .object({
    clientId: z.string().min(1).max(500),
    clientSecret: z.string().max(20_000).optional(),
    accessToken: z.string().max(20_000).optional(),
    refreshToken: z.string().max(20_000).optional(),
    expiresAt: z.number().int().positive().optional(),
    scope: z.string().max(20_000).optional(),
    tokenType: z.string().max(40).optional(),
  })
  .refine((oauth) => Boolean(oauth.accessToken || oauth.refreshToken), "Envie accessToken ou refreshToken");

export const importSourceSchema = createSourceSchema
  .omit({ oauthClient: true, visibility: true })
  .extend({ oauth: importedOAuthSchema.optional() });

export const sourceAuthKindSchema = z.enum(["oauth", "header", "none", "unknown"]);

export const detectSourceAuthSchema = z.object({ url: z.url() });

export const listSourcesSchema = z.object({ status: sourceStatusSchema.optional() });

export const importSourcesSchema = z.union([
  z.object({ sources: z.array(importSourceSchema).max(500) }),
  z.object({ config: z.string().min(1) }),
]);

const bulkSourceNamesSchema = z.array(z.string().min(1)).min(1).max(200);

export const bulkSourceVisibilitySchema = z.object({
  names: bulkSourceNamesSchema,
  visibility: visibilitySchema,
});

export const bulkSourceContextSchema = z.object({
  names: bulkSourceNamesSchema,
  memories: z.array(memorySlugSchema).max(200).default([]),
  skills: z.array(skillSlugSchema).max(200).default([]),
  mode: z.enum(["add", "replace", "remove"]).default("add"),
});
