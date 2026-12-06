import {
  type CreateSecretInput,
  fail,
  ok,
  type Result,
  type SecretValueView,
  type SecretView,
  type UpdateSecretInput,
} from "@runelay/shared";
import {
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
  secretNameTaken,
  updateSecretRow,
} from "@/modules/secrets/repositories/secret.repository";
import { seal, unseal } from "@/shared/crypto";

export { listSecretViews as listSecrets } from "@/modules/secrets/repositories/secret.repository";

const sealValue = (organizationId: string, id: string, value: string) =>
  seal(value, { table: SECRET_TABLE, row: id, organizationId });

const ensureKeys = (organizationId: string, apiKeyIds: string[] | undefined): Result<null> => {
  if (!apiKeyIds?.length) return ok(null);
  const found = countOrganizationKeys(organizationId, apiKeyIds);
  if (found.error) return found;
  return found.data === new Set(apiKeyIds).size ? ok(null) : fail("API_KEY_NOT_FOUND", SECRET_UNKNOWN_KEYS_MESSAGE);
};

const viewOf = (organizationId: string, id: string): Result<SecretView> => {
  const view = findSecretView(organizationId, id);
  if (view.error) return view;
  return view.data ? ok(view.data) : fail("SECRET_NOT_FOUND");
};

export const createSecret = (
  organizationId: string,
  createdBy: string,
  { name, value, apiKeyIds }: CreateSecretInput,
): Result<SecretView> => {
  const taken = secretNameTaken(organizationId, name);
  if (taken.error) return taken;
  if (taken.data) return fail("ALREADY_EXISTS", secretTakenMessage(name));
  const keys = ensureKeys(organizationId, apiKeyIds);
  if (keys.error) return keys;
  const id = crypto.randomUUID();
  const inserted = insertSecret(organizationId, {
    id,
    name,
    sealed: sealValue(organizationId, id, value),
    createdBy,
    apiKeyIds,
  });
  return inserted.error ? inserted : viewOf(organizationId, id);
};

export const updateSecret = (
  organizationId: string,
  id: string,
  { value, apiKeyIds }: UpdateSecretInput,
): Result<SecretView> => {
  const keys = ensureKeys(organizationId, apiKeyIds);
  if (keys.error) return keys;
  const updated = updateSecretRow(organizationId, id, {
    sealed: value === undefined ? undefined : sealValue(organizationId, id, value),
    apiKeyIds,
  });
  if (updated.error) return updated;
  return updated.data ? viewOf(organizationId, id) : fail("SECRET_NOT_FOUND");
};

export const deleteSecret = (organizationId: string, id: string): Result<null> => {
  const deleted = deleteSecretRow(organizationId, id);
  if (deleted.error) return deleted;
  return deleted.data ? ok(null) : fail("SECRET_NOT_FOUND");
};

export const readGrantedSecret = (
  organizationId: string,
  apiKeyId: string,
  name: string,
): Result<SecretValueView | null> => {
  const row = findGrantedSecret(organizationId, apiKeyId, name);
  if (row.error) return row;
  if (!row.data) return ok(null);
  const value = unseal<string>(row.data.sealed, { table: SECRET_TABLE, row: row.data.id, organizationId });
  return value.error ? value : ok({ name, value: value.data });
};
