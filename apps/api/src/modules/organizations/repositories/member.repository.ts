import { attemptSync, type MemberView, type OrganizationRole, ok, type Result } from "@runelay/shared";
import { db } from "@/db/connection";
import { roleNameColumn } from "@/modules/organizations/repositories/role.repository";
import { SQL_NOW } from "@/shared/constants/sql.constants";

const MEMBER_SELECT = `SELECT m.id, m.userId, u.name, u.email, u.image, m.role, ${roleNameColumn("m.role", "r.name")}, m.createdAt
  FROM member m JOIN "user" u ON u.id = m.userId
  LEFT JOIN organization_roles r ON r.organization_id = m.organizationId AND r.id = m.role`;

export const listMemberRows = (organizationId: string): Result<MemberView[]> =>
  attemptSync(
    () =>
      db
        .query<MemberView, [string]>(
          `${MEMBER_SELECT} WHERE m.organizationId = ? ORDER BY m.role = 'owner' DESC, m.createdAt`,
        )
        .all(organizationId),
    "STORAGE_FAILED",
  );

export const findMemberRow = (organizationId: string, memberId: string): Result<MemberView | null> => {
  const row = attemptSync(
    () =>
      db
        .query<MemberView, [string, string]>(`${MEMBER_SELECT} WHERE m.organizationId = ? AND m.id = ?`)
        .get(organizationId, memberId),
    "STORAGE_FAILED",
  );
  return row.error ? row : ok(row.data);
};

export const updateMemberRole = (organizationId: string, memberId: string, role: OrganizationRole): Result<null> => {
  const updated = attemptSync(
    () =>
      db.query("UPDATE member SET role = ? WHERE organizationId = ? AND id = ?").run(role, organizationId, memberId),
    "STORAGE_FAILED",
  );
  return updated.error ? updated : ok(null);
};

export const insertMember = (organizationId: string, userId: string, role: OrganizationRole): Result<null> => {
  const inserted = attemptSync(
    () =>
      db
        .query(
          `INSERT INTO member (id, organizationId, userId, role, createdAt)
           SELECT ?1, ?2, ?3, ?4, ${SQL_NOW}
           WHERE NOT EXISTS (SELECT 1 FROM member WHERE organizationId = ?2 AND userId = ?3)`,
        )
        .run(crypto.randomUUID(), organizationId, userId, role),
    "STORAGE_FAILED",
  );
  return inserted.error ? inserted : ok(null);
};

export const deleteMemberRow = (organizationId: string, memberId: string, userId: string): Result<null> =>
  attemptSync(
    db.transaction(() => {
      const ownedKeys = "SELECT key_id FROM api_key_owners WHERE organization_id = ?1 AND user_id = ?2";
      db.query(`DELETE FROM api_key_secrets WHERE key_id IN (${ownedKeys})`).run(organizationId, userId);
      db.query(`DELETE FROM apikey WHERE referenceId = ?1 AND id IN (${ownedKeys})`).run(organizationId, userId);
      db.query("DELETE FROM api_key_owners WHERE organization_id = ? AND user_id = ?").run(organizationId, userId);
      for (const table of ["sources", "memories", "skills"])
        db.query(`UPDATE ${table} SET owner_user_id = NULL WHERE organization_id = ? AND owner_user_id = ?`).run(
          organizationId,
          userId,
        );
      db.query("DELETE FROM member WHERE organizationId = ? AND id = ?").run(organizationId, memberId);
      return null;
    }),
    "STORAGE_FAILED",
  );

export const moveSessionsOff = (userId: string, organizationId: string): Result<null> => {
  const moved = attemptSync(
    () =>
      db
        .query(
          `UPDATE session SET activeOrganizationId = (
             SELECT m.organizationId FROM member m WHERE m.userId = session.userId ORDER BY m.createdAt LIMIT 1
           ) WHERE userId = ? AND activeOrganizationId = ?`,
        )
        .run(userId, organizationId),
    "STORAGE_FAILED",
  );
  return moved.error ? moved : ok(null);
};
