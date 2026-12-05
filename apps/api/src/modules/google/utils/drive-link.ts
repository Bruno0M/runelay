import { createHmac, timingSafeEqual } from "node:crypto";
import { attemptSync, fail, ok, type Result } from "@runelay/shared";
import { env } from "@/config/env";
import { findMembershipRole } from "@/modules/auth/repositories/membership.repository";
import { DRIVE_FILES_PATH, DRIVE_LINK_PURPOSE, DRIVE_LINK_TTL_MS } from "@/modules/google/constants/google.constants";
import { findSource, isSourceHidden } from "@/modules/sources/repositories/source.repository";
import type { SourceKey } from "@/modules/sources/types/source.types";
import { deriveKey } from "@/shared/crypto";

interface DriveLinkClaims {
  o: string;
  n: string;
  f: string;
  e: number;
  v: string | null;
  a: string | null;
}

export interface DriveLink {
  key: SourceKey;
  fileId: string;
}

const LINK_REVOKED = "Link inválido.";

const signature = (payload: string) =>
  createHmac("sha256", deriveKey(DRIVE_LINK_PURPOSE)).update(payload).digest("base64url");

const accountOf = (key: SourceKey) => findSource(key).data?.oauth.google?.email ?? null;

export const signDriveLink = (key: SourceKey, fileId: string, now = Date.now(), viewerId: string | null = null) => {
  const expiresAt = now + DRIVE_LINK_TTL_MS;
  const claims: DriveLinkClaims = {
    o: key.organizationId,
    n: key.name,
    f: fileId,
    e: expiresAt,
    v: viewerId,
    a: accountOf(key),
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return { url: `${env.PUBLIC_URL}${DRIVE_FILES_PATH}/${payload}.${signature(payload)}`, expiresAt };
};

const sameSignature = (expected: string, received: string) => {
  const left = Buffer.from(expected);
  const right = Buffer.from(received);
  return left.length === right.length && timingSafeEqual(left, right);
};

const stillAllowed = (key: SourceKey, viewerId: string | null, account: string | null) => {
  if (findSource(key).error || accountOf(key) !== account) return false;
  if (isSourceHidden(key, viewerId).data !== false) return false;
  return viewerId === null || Boolean(findMembershipRole(viewerId, key.organizationId).data);
};

export const verifyDriveLink = (token: string, now = Date.now()): Result<DriveLink> => {
  const [payload = "", received = ""] = token.split(".");
  if (!payload || !sameSignature(signature(payload), received)) return fail("NOT_FOUND", LINK_REVOKED);
  const parsed = attemptSync(
    () => JSON.parse(Buffer.from(payload, "base64url").toString()) as DriveLinkClaims,
    "NOT_FOUND",
  );
  if (parsed.error) return parsed;
  const { o, n, f, e, v = null, a = null } = parsed.data;
  if (typeof e !== "number" || e < now) return fail("NOT_FOUND", "Link expirado. Peça um novo.");
  const key = { organizationId: o, name: n };
  if (!stillAllowed(key, v, a)) return fail("NOT_FOUND", LINK_REVOKED);
  return ok({ key, fileId: f });
};
