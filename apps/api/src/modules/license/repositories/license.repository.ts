import { attemptSync } from "@runelay/shared";
import { db } from "@/db/connection";
import { INSTALL_KIND_SETTING_KEY, LICENSE_SETTING_KEY } from "@/modules/license/constants/license.constants";
import { SQL_NOW } from "@/shared/constants/sql.constants";

export const findStoredLicenseKey = () =>
  attemptSync(
    () =>
      db.query<{ value: string }, [string]>("SELECT value FROM settings WHERE key = ?").get(LICENSE_SETTING_KEY)
        ?.value ?? null,
    "STORAGE_FAILED",
  );

export const storeLicenseKey = (key: string) =>
  attemptSync(
    () =>
      db
        .query(
          `INSERT INTO settings (key, value) VALUES (?, ?)
           ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = ${SQL_NOW}`,
        )
        .run(LICENSE_SETTING_KEY, key),
    "STORAGE_FAILED",
  );

export const findInstallKind = () =>
  attemptSync(
    () =>
      db.query<{ value: string }, [string]>("SELECT value FROM settings WHERE key = ?").get(INSTALL_KIND_SETTING_KEY)
        ?.value ?? null,
    "STORAGE_FAILED",
  );

export const seedInstallKind = (kind: string) =>
  attemptSync(
    () => db.query("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)").run(INSTALL_KIND_SETTING_KEY, kind),
    "STORAGE_FAILED",
  );
