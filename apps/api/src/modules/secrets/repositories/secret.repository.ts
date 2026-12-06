import { attemptSync, ok, type Result, type SecretView } from "@runelay/shared";
import { db } from "@/db/connection";
import { SECRET_VIEW_SELECT } from "@/modules/secrets/constants/secret.constants";
import type { SealedSecretRow, SecretViewRow } from "@/modules/secrets/types/secret.types";
import { SQL_NOW } from "@/shared/constants/sql.constants";

const toView = ({ apiKeyIds, ...row }: SecretViewRow): SecretView => ({
  ...row,
  apiKeyIds: JSON.parse(apiKeyIds) as string[],
});

const replaceGrants = (organizationId: string, secretId: string, apiKeyIds: string[]) => {
  db.query("DELETE FROM user_secret_grants WHERE organization_id = ? AND secret_id = ?").run(organizationId, secretId);
  const insert = db.query("INSERT INTO user_secret_grants (organization_id, secret_id, api_key_id) VALUES (?, ?, ?)");
  for (const apiKeyId of new Set(apiKeyIds)) insert.run(organizationId, secretId, apiKeyId);
};

export const listSecretViews = (organizationId: string): Result<SecretView[]> => {
  const rows = attemptSync(
    () =>
      db
        .query<SecretViewRow, [string]>(`${SECRET_VIEW_SELECT} WHERE s.organization_id = ? ORDER BY s.name`)
        .all(organizationId),
    "STORAGE_FAILED",
  );
  return rows.error ? rows : ok(rows.data.map(toView));
};

export const findSecretView = (organizationId: string, id: string): Result<SecretView | null> => {
  const row = attemptSync(
    () =>
      db
        .query<SecretViewRow, [string, string]>(`${SECRET_VIEW_SELECT} WHERE s.organization_id = ? AND s.id = ?`)
        .get(organizationId, id),
    "STORAGE_FAILED",
  );
  if (row.error) return row;
  return ok(row.data ? toView(row.data) : null);
};

export const secretNameTaken = (organizationId: string, name: string): Result<boolean> =>
  attemptSync(
    () =>
      db.query("SELECT 1 FROM user_secrets WHERE organization_id = ? AND name = ?").get(organizationId, name) !== null,
    "STORAGE_FAILED",
  );

export const countOrganizationKeys = (organizationId: string, apiKeyIds: string[]): Result<number> =>
  attemptSync(
    () =>
      db
        .query<{ total: number }, [string, string]>(
          "SELECT COUNT(*) AS total FROM apikey WHERE referenceId = ? AND id IN (SELECT value FROM json_each(?))",
        )
        .get(organizationId, JSON.stringify([...new Set(apiKeyIds)]))?.total ?? 0,
    "STORAGE_FAILED",
  );

export const insertSecret = (
  organizationId: string,
  {
    id,
    name,
    sealed,
    createdBy,
    apiKeyIds,
  }: SealedSecretRow & { name: string; createdBy: string; apiKeyIds: string[] },
): Result<null> =>
  attemptSync(
    db.transaction(() => {
      db.query("INSERT INTO user_secrets (organization_id, id, name, sealed, created_by) VALUES (?, ?, ?, ?, ?)").run(
        organizationId,
        id,
        name,
        sealed,
        createdBy,
      );
      replaceGrants(organizationId, id, apiKeyIds);
      return null;
    }),
    "STORAGE_FAILED",
  );

export const updateSecretRow = (
  organizationId: string,
  id: string,
  { sealed, apiKeyIds }: { sealed?: string; apiKeyIds?: string[] },
): Result<boolean> =>
  attemptSync(
    db.transaction(() => {
      const updated = db
        .query(
          `UPDATE user_secrets SET sealed = COALESCE(?, sealed), updated_at = ${SQL_NOW}
           WHERE organization_id = ? AND id = ?`,
        )
        .run(sealed ?? null, organizationId, id);
      if (!updated.changes) return false;
      if (apiKeyIds) replaceGrants(organizationId, id, apiKeyIds);
      return true;
    }),
    "STORAGE_FAILED",
  );

export const deleteSecretRow = (organizationId: string, id: string): Result<boolean> =>
  attemptSync(
    db.transaction(() => {
      db.query("DELETE FROM user_secret_grants WHERE organization_id = ? AND secret_id = ?").run(organizationId, id);
      return (
        db.query("DELETE FROM user_secrets WHERE organization_id = ? AND id = ?").run(organizationId, id).changes > 0
      );
    }),
    "STORAGE_FAILED",
  );

export const findGrantedSecret = (
  organizationId: string,
  apiKeyId: string,
  name: string,
): Result<SealedSecretRow | null> =>
  attemptSync(
    () =>
      db
        .query<SealedSecretRow, [string, string, string]>(
          `SELECT s.id, s.sealed FROM user_secrets s
           JOIN user_secret_grants g ON g.organization_id = s.organization_id AND g.secret_id = s.id
           JOIN apikey k ON k.id = g.api_key_id AND k.referenceId = s.organization_id
           WHERE s.organization_id = ? AND s.name = ? AND g.api_key_id = ?`,
        )
        .get(organizationId, name, apiKeyId),
    "STORAGE_FAILED",
  );
