import { z } from "zod";
import { paginationSchema } from "../pagination/pagination.schema";
import { visibilitySchema } from "../visibility/visibility.schema";
import { MEMORY_BULK_LIMIT, memoryFolderIdSchema, memoryFolderNameSchema } from "./memory-folder.schema";

export const memoryTypeSchema = z.enum(["user", "feedback", "project", "reference"]);

export const memorySlugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use letras minúsculas, números e hífen");

const memoryFields = {
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(400),
  type: memoryTypeSchema,
  body: z.string().max(100_000),
  pinned: z.boolean(),
  folderId: memoryFolderIdSchema.nullable(),
};

export const createMemorySchema = z.object({
  ...memoryFields,
  slug: memorySlugSchema,
  description: memoryFields.description.default(""),
  pinned: memoryFields.pinned.default(false),
  folderId: memoryFields.folderId.optional(),
  visibility: visibilitySchema.optional(),
});

export const updateMemorySchema = z
  .object({ ...memoryFields, visibility: visibilitySchema })
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Envie ao menos um campo");

export const listMemoriesSchema = paginationSchema.extend({
  query: z.string().trim().max(200).optional(),
  type: memoryTypeSchema.optional(),
  pinned: z.enum(["true", "false"]).optional(),
  visibility: visibilitySchema.optional(),
  folder: memoryFolderIdSchema.optional(),
});

export const bulkMemoryFolderSchema = z.object({
  slugs: z.array(memorySlugSchema).min(1).max(MEMORY_BULK_LIMIT),
  folderId: memoryFolderIdSchema.nullable(),
});

export const bulkMemoryVisibilitySchema = z.object({
  slugs: z.array(memorySlugSchema).min(1).max(MEMORY_BULK_LIMIT),
  visibility: visibilitySchema,
});

export const bulkMemoryDeleteSchema = z.object({
  slugs: z.array(memorySlugSchema).min(1).max(MEMORY_BULK_LIMIT),
});

export const pushedAtSchema = z.iso.datetime({ offset: true });

export const importedMemorySchema = createMemorySchema.extend({ updatedAt: pushedAtSchema.optional() });

export const importMemoriesSchema = z.object({
  memories: z.array(importedMemorySchema).max(2000),
});

export const memoryWriteSchema = z.object({
  slug: memorySlugSchema,
  body: memoryFields.body,
  name: memoryFields.name.optional(),
  description: memoryFields.description.optional(),
  type: memoryTypeSchema.optional(),
  visibility: visibilitySchema.optional(),
  folderId: memoryFields.folderId.optional(),
  folder: memoryFolderNameSchema.optional(),
});

export const MEMORY_IMPORT_TOOL_LIMIT = 200;

export const memoryImportToolSchema = z.object({
  items: z
    .array(
      z.object({
        slug: z.string(),
        body: z.string(),
        name: z.string().optional(),
        description: z.string().optional(),
        type: z.string().optional(),
        createdAt: z.string().optional(),
        visibility: visibilitySchema.optional(),
        folderId: memoryFields.folderId.optional(),
        folder: memoryFolderNameSchema.optional(),
      }),
    )
    .min(1)
    .max(MEMORY_IMPORT_TOOL_LIMIT),
});

export const memoryImportItemSchema = memoryWriteSchema.extend({ createdAt: pushedAtSchema.optional() });

export const memoryListToolSchema = listMemoriesSchema.extend({ pinned: z.boolean().optional() });

export const memoryUpdateToolSchema = z
  .object({
    slug: memorySlugSchema.optional(),
    slugs: z.array(memorySlugSchema).min(1).max(MEMORY_BULK_LIMIT).optional(),
    name: memoryFields.name.optional(),
    description: memoryFields.description.optional(),
    type: memoryTypeSchema.optional(),
    visibility: visibilitySchema.optional(),
    folderId: memoryFields.folderId.optional(),
    folder: memoryFolderNameSchema.optional(),
  })
  .refine(({ slug, slugs }) => (slug === undefined) !== (slugs === undefined), "Envie slug ou slugs, não os dois")
  .refine(
    ({ slug: _slug, slugs: _slugs, ...fields }) => Object.values(fields).some((value) => value !== undefined),
    "Envie ao menos um campo",
  )
  .refine(
    ({ slugs, name, description, type }) =>
      slugs === undefined || (name === undefined && description === undefined && type === undefined),
    "Com slugs, só dá para mudar folder, folderId e visibility",
  );
