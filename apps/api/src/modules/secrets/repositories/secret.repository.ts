import { attemptSync, type GrantedSecretView, ok, type Result, type SecretView } from "@runelay/shared";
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

export const listSecretViews = (organizationId: string, ownerId: string): Result<SecretView[]> => {
  const rows = attemptSync(
    () =>
      db
        .query<SecretViewRow, [string, string]>(
          `${SECRET_VIEW_SELECT} WHERE s.organization_id = ? AND s.owner_id = ? ORDER BY s.name`,
        )
        .all(organizationId, ownerId),
    "STORAGE_FAILED",
  );
  return rows.error ? rows : ok(rows.data.map(toView));
};

export const findSecretView = (organizationId: string, ownerId: string, id: string): Result<SecretView | null> => {
  const row = attemptSync(
    () =>
      db
        .query<SecretViewRow, [string, string, string]>(
          `${SECRET_VIEW_SELECT} WHERE s.organization_id = ? AND s.owner_id = ? AND s.id = ?`,
        )
        .get(organizationId, ownerId, id),
    "STORAGE_FAILED",
  );
  if (row.error) return row;
  return ok(row.data ? toView(row.data) : null);
};

export const secretNameTaken = (
  organizationId: string,
  ownerId: string,
  name: string,
  exceptId = "",
): Result<boolean> =>
  attemptSync(
    () =>
      db
        .query("SELECT 1 FROM user_secrets WHERE organization_id = ? AND owner_id = ? AND name = ? AND id != ?")
        .get(organizationId, ownerId, name, exceptId) !== null,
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
  { id, name, sealed, ownerId, apiKeyIds }: SealedSecretRow & { name: string; ownerId: string; apiKeyIds: string[] },
): Result<null> =>
  attemptSync(
    db.transaction(() => {
      db.query("INSERT INTO user_secrets (organization_id, id, name, sealed, owner_id) VALUES (?, ?, ?, ?, ?)").run(
        organizationId,
        id,
        name,
        sealed,
        ownerId,
      );
      replaceGrants(organizationId, id, apiKeyIds);
      return null;
    }),
    "STORAGE_FAILED",
  );

export const updateSecretRow = (
  organizationId: string,
  ownerId: string,
  id: string,
  { name, sealed, apiKeyIds }: { name?: string; sealed?: string; apiKeyIds?: string[] },
): Result<boolean> =>
  attemptSync(
    db.transaction(() => {
      const updated = db
        .query(
          `UPDATE user_secrets SET name = COALESCE(?, name), sealed = COALESCE(?, sealed), updated_at = ${SQL_NOW}
           WHERE organization_id = ? AND owner_id = ? AND id = ?`,
        )
        .run(name ?? null, sealed ?? null, organizationId, ownerId, id);
      if (!updated.changes) return false;
      if (apiKeyIds) replaceGrants(organizationId, id, apiKeyIds);
      return true;
    }),
    "STORAGE_FAILED",
  );

export const deleteSecretRow = (organizationId: string, ownerId: string, id: string): Result<boolean> =>
  attemptSync(
    db.transaction(() => {
      const deleted = db
        .query("DELETE FROM user_secrets WHERE organization_id = ? AND owner_id = ? AND id = ?")
        .run(organizationId, ownerId, id);
      if (!deleted.changes) return false;
      db.query("DELETE FROM user_secret_grants WHERE organization_id = ? AND secret_id = ?").run(organizationId, id);
      return true;
    }),
    "STORAGE_FAILED",
  );

const GRANTED_TO_KEY = `FROM user_secrets s
  JOIN user_secret_grants g ON g.organization_id = s.organization_id AND g.secret_id = s.id
  JOIN apikey k ON k.id = g.api_key_id AND k.referenceId = s.organization_id
  WHERE s.organization_id = ? AND s.owner_id = ? AND g.api_key_id = ?`;

export const findGrantedSecret = (
  organizationId: string,
  ownerId: string,
  apiKeyId: string,
  name: string,
): Result<SealedSecretRow | null> =>
  attemptSync(
    () =>
      db
        .query<SealedSecretRow, [string, string, string, string]>(
          `SELECT s.id, s.sealed ${GRANTED_TO_KEY} AND s.name = ?`,
        )
        .get(organizationId, ownerId, apiKeyId, name),
    "STORAGE_FAILED",
  );

export const listGrantedSecretNames = (
  organizationId: string,
  ownerId: string,
  apiKeyId: string,
): Result<GrantedSecretView[]> =>
  attemptSync(
    () =>
      db
        .query<GrantedSecretView, [string, string, string]>(
          `SELECT s.name, s.updated_at AS updatedAt ${GRANTED_TO_KEY} ORDER BY s.name`,
        )
        .all(organizationId, ownerId, apiKeyId),
    "STORAGE_FAILED",
  );
