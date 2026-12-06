import {
  type CreateSecretInput,
  fail,
  type GrantedSecretView,
  ok,
  type Result,
  type SecretValueView,
  type SecretView,
  type UpdateSecretInput,
} from "@runelay/shared";
import { findApiKeyOwner } from "@/modules/api-keys/repositories/api-key.repository";
import {
  SECRET_FOREIGN_KEYS_MESSAGE,
  SECRET_TABLE,
  SECRET_UNKNOWN_KEYS_MESSAGE,
  secretTakenMessage,
} from "@/modules/secrets/constants/secret.constants";
import {
  countOrganizationKeys,
  deleteSecretRow,
  findGrantedSecret,
  findSecretView,
  insertSecret,
  listGrantedSecretNames,
  secretNameTaken,
  updateSecretRow,
} from "@/modules/secrets/repositories/secret.repository";
import { seal, unseal } from "@/shared/crypto";

export { listSecretViews as listSecrets } from "@/modules/secrets/repositories/secret.repository";

const sealValue = (organizationId: string, id: string, value: string) =>
  seal(value, { table: SECRET_TABLE, row: id, organizationId });

const ensureOwnKeys = (organizationId: string, ownerId: string, apiKeyIds: string[] | undefined): Result<null> => {
  if (!apiKeyIds?.length) return ok(null);
  const unique = [...new Set(apiKeyIds)];
  const found = countOrganizationKeys(organizationId, unique);
  if (found.error) return found;
  if (found.data !== unique.length) return fail("API_KEY_NOT_FOUND", SECRET_UNKNOWN_KEYS_MESSAGE);
  for (const apiKeyId of unique) {
    const keyOwner = findApiKeyOwner(apiKeyId);
    if (keyOwner.error) return keyOwner;
    if (keyOwner.data !== ownerId) return fail("INVALID_INPUT", SECRET_FOREIGN_KEYS_MESSAGE);
  }
  return ok(null);
};

const ensureNameFree = (organizationId: string, ownerId: string, name: string, exceptId?: string): Result<null> => {
  const taken = secretNameTaken(organizationId, ownerId, name, exceptId);
  if (taken.error) return taken;
  return taken.data ? fail("ALREADY_EXISTS", secretTakenMessage(name)) : ok(null);
};

const viewOf = (organizationId: string, ownerId: string, id: string): Result<SecretView> => {
  const view = findSecretView(organizationId, ownerId, id);
  if (view.error) return view;
  return view.data ? ok(view.data) : fail("SECRET_NOT_FOUND");
};

export const createSecret = (
  organizationId: string,
  ownerId: string,
  { name, value, apiKeyIds }: CreateSecretInput,
): Result<SecretView> => {
  const free = ensureNameFree(organizationId, ownerId, name);
  if (free.error) return free;
  const keys = ensureOwnKeys(organizationId, ownerId, apiKeyIds);
  if (keys.error) return keys;
  const id = crypto.randomUUID();
  const inserted = insertSecret(organizationId, {
    id,
    name,
    sealed: sealValue(organizationId, id, value),
    ownerId,
    apiKeyIds,
  });
  return inserted.error ? inserted : viewOf(organizationId, ownerId, id);
};

export const updateSecret = (
  organizationId: string,
  ownerId: string,
  id: string,
  { name, value, apiKeyIds }: UpdateSecretInput,
): Result<SecretView> => {
  const current = viewOf(organizationId, ownerId, id);
  if (current.error) return current;
  if (name !== undefined) {
    const free = ensureNameFree(organizationId, ownerId, name, id);
    if (free.error) return free;
  }
  const keys = ensureOwnKeys(organizationId, ownerId, apiKeyIds);
  if (keys.error) return keys;
  const updated = updateSecretRow(organizationId, ownerId, id, {
    name,
    sealed: value === undefined ? undefined : sealValue(organizationId, id, value),
    apiKeyIds,
  });
  if (updated.error) return updated;
  return updated.data ? viewOf(organizationId, ownerId, id) : fail("SECRET_NOT_FOUND");
};

export const deleteSecret = (organizationId: string, ownerId: string, id: string): Result<null> => {
  const deleted = deleteSecretRow(organizationId, ownerId, id);
  if (deleted.error) return deleted;
  return deleted.data ? ok(null) : fail("SECRET_NOT_FOUND");
};

export const listGrantedSecrets = (organizationId: string, apiKeyId: string): Result<GrantedSecretView[]> => {
  const keyOwner = findApiKeyOwner(apiKeyId);
  if (keyOwner.error) return keyOwner;
  return keyOwner.data ? listGrantedSecretNames(organizationId, keyOwner.data, apiKeyId) : ok([]);
};

export const readGrantedSecret = (
  organizationId: string,
  apiKeyId: string,
  name: string,
): Result<SecretValueView | null> => {
  const keyOwner = findApiKeyOwner(apiKeyId);
  if (keyOwner.error) return keyOwner;
  if (!keyOwner.data) return ok(null);
  const row = findGrantedSecret(organizationId, keyOwner.data, apiKeyId, name);
  if (row.error) return row;
  if (!row.data) return ok(null);
  const value = unseal<string>(row.data.sealed, { table: SECRET_TABLE, row: row.data.id, organizationId });
  return value.error ? value : ok({ name, value: value.data });
};
