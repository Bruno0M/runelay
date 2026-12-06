import type { z } from "zod";
import type { createSecretSchema, updateSecretSchema } from "./secret.schema";

export type CreateSecretInput = z.infer<typeof createSecretSchema>;
export type UpdateSecretInput = z.infer<typeof updateSecretSchema>;

export interface SecretView {
  id: string;
  name: string;
  apiKeyIds: string[];
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface SecretValueView {
  name: string;
  value: string;
}

export interface GrantedSecretView {
  name: string;
  updatedAt: string;
}
