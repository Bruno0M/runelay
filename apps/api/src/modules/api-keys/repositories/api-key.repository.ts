import { type ApiKeyView, attemptSync, fail, ok, type Result } from "@runelay/shared";
import { db } from "@/db/connection";
import { likePattern } from "@/shared/utils/like-pattern";

const VIEW_SELECT = `SELECT k.id, k.name, k.start, k.createdAt, k.lastRequest, k.expiresAt, o.user_id AS ownerId
  FROM apikey k LEFT JOIN api_key_owners o ON o.key_id = k.id`;

export const listApiKeyViews = (
  organizationId: string,
  ownerId: string | null = null,
  query: string | null = null,
): Result<ApiKeyView[]> =>
  attemptSync(
    () =>
      db
        .query<ApiKeyView, [string, string | null, string | null]>(
          `${VIEW_SELECT} WHERE k.referenceId = ?1 AND (?2 IS NULL OR o.user_id = ?2)
             AND (?3 IS NULL OR k.name LIKE ?3 ESCAPE '\\') ORDER BY k.createdAt DESC`,
        )
        .all(organizationId, ownerId, query ? likePattern(query) : null),
    "STORAGE_FAILED",
  );

export const findApiKeyView = (organizationId: string, id: string): Result<ApiKeyView> => {
  const row = attemptSync(
    () =>
      db
        .query<ApiKeyView, [string, string]>(`${VIEW_SELECT} WHERE k.referenceId = ? AND k.id = ?`)
        .get(organizationId, id),
    "STORAGE_FAILED",
  );
  if (row.error) return row;
  return row.data ? ok(row.data) : fail("API_KEY_NOT_FOUND");
};

export const saveApiKeyOwner = (organizationId: string, keyId: string, userId: string): Result<null> => {
  const saved = attemptSync(
    () =>
      db
        .query("INSERT OR REPLACE INTO api_key_owners (key_id, organization_id, user_id) VALUES (?, ?, ?)")
        .run(keyId, organizationId, userId),
    "STORAGE_FAILED",
  );
  return saved.error ? saved : ok(null);
};

export const findApiKeyOwner = (keyId: string): Result<string | null> => {
  const row = attemptSync(
    () =>
      db
        .query<{ userId: string }, [string]>(
          `SELECT o.user_id AS userId FROM api_key_owners o
           JOIN member m ON m.userId = o.user_id AND m.organizationId = o.organization_id
           WHERE o.key_id = ?`,
        )
        .get(keyId),
    "STORAGE_FAILED",
  );
  return row.error ? row : ok(row.data?.userId ?? null);
};

export const backfillApiKeyOwners = (): Result<number> =>
  attemptSync(
    () =>
      db
        .query(
          `INSERT INTO api_key_owners (key_id, organization_id, user_id)
           SELECT k.id, k.referenceId, (
             SELECT m.userId FROM member m WHERE m.organizationId = k.referenceId
             ORDER BY m.role = 'owner' DESC, m.createdAt LIMIT 1
           )
           FROM apikey k
           WHERE NOT EXISTS (SELECT 1 FROM api_key_owners o WHERE o.key_id = k.id)
             AND EXISTS (SELECT 1 FROM member m WHERE m.organizationId = k.referenceId)`,
        )
        .run().changes,
    "STORAGE_FAILED",
  );

export const deleteApiKeyRow = (organizationId: string, id: string): Result<null> => {
  const deleted = attemptSync(
    () =>
      db.transaction(() => {
        db.query("DELETE FROM api_key_owners WHERE organization_id = ? AND key_id = ?").run(organizationId, id);
        db.query("DELETE FROM user_secret_grants WHERE organization_id = ? AND api_key_id = ?").run(organizationId, id);
        return db.query("DELETE FROM apikey WHERE referenceId = ? AND id = ?").run(organizationId, id);
      })(),
    "STORAGE_FAILED",
  );
  if (deleted.error) return deleted;
  return deleted.data.changes ? ok(null) : fail("API_KEY_NOT_FOUND");
};

const OWNED_BY_NAME = `FROM apikey k JOIN api_key_owners o ON o.key_id = k.id AND o.organization_id = k.referenceId
  WHERE k.referenceId = ? AND o.user_id = ? AND k.name = ?`;

export const findApiKeyIdsByName = (organizationId: string, ownerId: string, name: string): Result<string[]> => {
  const rows = attemptSync(
    () =>
      db
        .query<{ id: string }, [string, string, string]>(`SELECT k.id ${OWNED_BY_NAME}`)
        .all(organizationId, ownerId, name),
    "STORAGE_FAILED",
  );
  return rows.error ? rows : ok(rows.data.map(({ id }) => id));
};

export const ownedKeyMatches = (organizationId: string, ownerId: string, name: string, hash: string): Result<boolean> =>
  attemptSync(
    () =>
      db
        .query<{ id: string }, [string, string, string, string]>(`SELECT k.id ${OWNED_BY_NAME} AND k.key = ?`)
        .get(organizationId, ownerId, name, hash) !== null,
    "STORAGE_FAILED",
  );

export const findOrganizationOwner = (organizationId: string): Result<string> => {
  const row = attemptSync(
    () =>
      db
        .query<{ userId: string }, [string]>(
          "SELECT userId FROM member WHERE organizationId = ? ORDER BY role = 'owner' DESC, createdAt LIMIT 1",
        )
        .get(organizationId),
    "STORAGE_FAILED",
  );
  if (row.error) return row;
  return row.data ? ok(row.data.userId) : fail("FORBIDDEN");
};
