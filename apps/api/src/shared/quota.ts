import { fail, ok, type Result } from "@runelay/shared";
import { env } from "@/config/env";
import { QUOTA_MESSAGES } from "@/shared/constants/quota.constants";

export const quotasEnabled = () => env.RUNELAY_QUOTAS;

export const withinQuota = (current: number, adding: number, max: number, message: string): Result<null> =>
  adding <= 0 || current + adding <= max ? ok(null) : fail("QUOTA_EXCEEDED", message);

export const importSizeQuota = (count: number): Result<null> =>
  !env.RUNELAY_QUOTAS || count <= env.RUNELAY_MAX_IMPORT_ITEMS
    ? ok(null)
    : fail("QUOTA_EXCEEDED", QUOTA_MESSAGES.importItems(env.RUNELAY_MAX_IMPORT_ITEMS));
