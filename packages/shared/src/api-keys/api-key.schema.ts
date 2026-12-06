import { z } from "zod";

export const createApiKeySchema = z.object({
  name: z.string().trim().min(1).max(64),
});

export const checkAgentKeySchema = createApiKeySchema.extend({
  key: z.string().min(1).max(512),
});

export const listApiKeysSchema = z.object({
  owner: z.literal("me").optional(),
  query: z.string().trim().max(64).optional(),
});
