import type { SecretView } from "@runelay/shared";

export interface SecretViewRow extends Omit<SecretView, "apiKeyIds"> {
  apiKeyIds: string;
}

export interface SealedSecretRow {
  id: string;
  sealed: string;
}
