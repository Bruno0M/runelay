import { z } from "zod";

export const SECRET_VALUE_MAX = 10_000;

export const SECRET_GRANTS_MAX = 100;

export const secretNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/, "Use letras minúsculas, números, hífen e sublinhado");

const secretValueSchema = z.string().min(1).max(SECRET_VALUE_MAX);

const secretGrantsSchema = z.array(z.string().trim().min(1).max(128)).max(SECRET_GRANTS_MAX);

export const createSecretSchema = z.object({
  name: secretNameSchema,
  value: secretValueSchema,
  apiKeyIds: secretGrantsSchema,
});

export const updateSecretSchema = z
  .object({ name: secretNameSchema, value: secretValueSchema, apiKeyIds: secretGrantsSchema })
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Envie ao menos um campo");

export const readSecretSchema = z.object({ name: secretNameSchema });
