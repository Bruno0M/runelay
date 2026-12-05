import { db } from "@/db/connection";

export const countUsers = () =>
  db.query<{ total: number }, []>(`SELECT COUNT(*) AS total FROM "user"`).get()?.total ?? 0;

export const findInstanceAdminId = () =>
  db.query<{ id: string }, []>(`SELECT id FROM "user" ORDER BY createdAt, rowid LIMIT 1`).get()?.id ?? null;

export const isEmailVerified = (userId: string) =>
  db.query<{ verified: number }, [string]>(`SELECT emailVerified AS verified FROM "user" WHERE id = ?`).get(userId)
    ?.verified === 1;
