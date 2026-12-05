import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "node:crypto";
import { attemptSync, type Result } from "@runelay/shared";
import { env } from "@/config/env";
import { HKDF_SALT, SEAL_ALGORITHM, SEAL_PREFIX, SEAL_PURPOSE } from "@/shared/constants/crypto.constants";

export type SealContext = { table: string; row: string; organizationId: string };

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export const deriveKey = (purpose: string, secret = env.RUNELAY_SECRET) =>
  Buffer.from(hkdfSync("sha256", secret, HKDF_SALT, `runelay:${purpose}`, 32));

const legacyKey = (secret: string) => createHash("sha256").update(`runeley:sources:${secret}`).digest();

const aadOf = ({ table, row, organizationId }: SealContext) =>
  Buffer.from(`${table}\u0000${row}\u0000${organizationId}`);

export const seal = (value: unknown, context: SealContext): string => {
  const iv = randomBytes(12);
  const cipher = createCipheriv(SEAL_ALGORITHM, deriveKey(SEAL_PURPOSE), iv);
  cipher.setAAD(aadOf(context));
  const body = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
  return `${SEAL_PREFIX}${Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64")}`;
};

const open = (raw: Buffer, key: Buffer, aad: Buffer | null) => {
  const decipher = createDecipheriv(SEAL_ALGORITHM, key, raw.subarray(0, 12));
  if (aad) decipher.setAAD(aad);
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString();
};

const openWithSecrets = (raw: Buffer, keyOf: (secret: string) => Buffer, aad: Buffer | null) => {
  try {
    return open(raw, keyOf(env.RUNELAY_SECRET), aad);
  } catch (error) {
    if (!env.RUNELAY_SECRET_PREVIOUS) throw error;
    return open(raw, keyOf(env.RUNELAY_SECRET_PREVIOUS), aad);
  }
};

const isLegacySeal = (blob: string) => !blob.startsWith(SEAL_PREFIX);

export const unseal = <T>(blob: string, context: SealContext): Result<T> =>
  attemptSync(() => {
    if (isLegacySeal(blob)) return JSON.parse(openWithSecrets(Buffer.from(blob, "base64"), legacyKey, null)) as T;
    const raw = Buffer.from(blob.slice(SEAL_PREFIX.length), "base64");
    const sealKey = (secret: string) => deriveKey(SEAL_PURPOSE, secret);
    return JSON.parse(openWithSecrets(raw, sealKey, aadOf(context))) as T;
  }, "STORAGE_FAILED");
