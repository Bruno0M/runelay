import { fail, type LicenseSource, type LicenseView, ok, type Result } from "@runelay/shared";
import { env } from "@/config/env";
import { countUsers, findInstanceAdminId } from "@/modules/auth/repositories/user.repository";
import {
  LEGACY_INSTALL_KIND,
  LICENSE_ACTIVATE_FORBIDDEN_MESSAGE,
  LICENSE_PREFIX,
  LICENSE_PRODUCT,
  LICENSE_PUBLIC_KEY,
  LICENSE_SIGNATURE_BYTES,
  LICENSE_VERSION,
  NEW_INSTALL_KIND,
  TEAMS_LICENSE_MESSAGE,
  UPGRADE_OFFER_UNTIL,
} from "@/modules/license/constants/license.constants";
import {
  findInstallKind,
  findStoredLicenseKey,
  seedInstallKind,
  storeLicenseKey,
} from "@/modules/license/repositories/license.repository";
import type { LicensePayload } from "@/modules/license/types/license.types";

const BASE64URL = /^[A-Za-z0-9_-]+$/;

const UNLICENSED: LicenseView = {
  licensed: false,
  email: null,
  issued: null,
  source: null,
  upgradeEligible: false,
  canActivate: false,
};

const verified = new Map<string, LicensePayload>();

let publicKey: Promise<CryptoKey> | null = null;

const verifier = () => {
  publicKey ??= crypto.subtle.importKey(
    "raw",
    Uint8Array.from(Buffer.from(LICENSE_PUBLIC_KEY, "base64")),
    { name: "Ed25519" },
    false,
    ["verify"],
  );
  return publicKey;
};

const decode = (part: string | undefined) =>
  part && BASE64URL.test(part) ? Uint8Array.from(Buffer.from(part, "base64url")) : null;

const isPayload = (value: unknown): value is LicensePayload => {
  const { v, id, email, product, issued } = (value ?? {}) as Partial<LicensePayload>;
  return (
    v === LICENSE_VERSION &&
    product === LICENSE_PRODUCT &&
    typeof id === "string" &&
    typeof email === "string" &&
    typeof issued === "string"
  );
};

const readPayload = (bytes: Uint8Array) => {
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return null;
  }
};

const normalizeLicenseKey = (key: string) => key.replace(/\s+/g, "");

const verifyKey = async (key: string): Promise<LicensePayload | null> => {
  if (!key.startsWith(LICENSE_PREFIX)) return null;
  const parts = key.slice(LICENSE_PREFIX.length).split(".");
  if (parts.length !== 2) return null;
  const payload = decode(parts[0]);
  const signature = decode(parts[1]);
  if (!payload || !signature || signature.length !== LICENSE_SIGNATURE_BYTES) return null;
  if (!(await crypto.subtle.verify({ name: "Ed25519" }, await verifier(), signature, payload))) return null;
  const parsed = readPayload(payload);
  return isPayload(parsed) ? parsed : null;
};

const verifyCached = async (key: string | null | undefined) => {
  if (!key) return null;
  const normalized = normalizeLicenseKey(key);
  const cached = verified.get(normalized);
  if (cached) return cached;
  const payload = await verifyKey(normalized);
  if (payload) verified.set(normalized, payload);
  return payload;
};

const toView = (payload: LicensePayload, source: LicenseSource): LicenseView => ({
  licensed: true,
  email: payload.email,
  issued: payload.issued,
  source,
  upgradeEligible: false,
  canActivate: false,
});

export const seedInstallKindOnStartup = () => {
  const current = findInstallKind();
  if (current.error || current.data) return;
  seedInstallKind(countUsers() > 0 ? LEGACY_INSTALL_KIND : NEW_INSTALL_KIND);
};

const describeKey = async (): Promise<Result<LicenseView>> => {
  const fromEnv = await verifyCached(env.RUNELAY_LICENSE);
  if (fromEnv) return ok(toView(fromEnv, "env"));
  const stored = findStoredLicenseKey();
  if (stored.error) return stored;
  const fromDb = await verifyCached(stored.data);
  return ok(fromDb ? toView(fromDb, "db") : UNLICENSED);
};

export const describeLicense = async (): Promise<Result<LicenseView>> => {
  const view = await describeKey();
  if (view.error) return view;
  const kind = findInstallKind();
  return ok({ ...view.data, upgradeEligible: kind.data === LEGACY_INSTALL_KIND && Date.now() <= UPGRADE_OFFER_UNTIL });
};

export const isLicensed = async () => (await describeLicense()).data?.licensed ?? false;

export const requireTeamsLicense = async (): Promise<Result<null>> =>
  (await isLicensed()) ? ok(null) : fail("LICENSE_REQUIRED", TEAMS_LICENSE_MESSAGE);

export const isInstanceAdmin = (userId: string) => findInstanceAdminId() === userId;

export const describeLicenseFor = async (userId: string): Promise<Result<LicenseView>> => {
  const view = await describeLicense();
  if (view.error) return view;
  const canActivate = isInstanceAdmin(userId);
  return ok({ ...view.data, email: canActivate ? view.data.email : null, canActivate });
};

export const activateLicense = async (userId: string, key: string): Promise<Result<LicenseView>> => {
  if (!isInstanceAdmin(userId)) return fail("FORBIDDEN", LICENSE_ACTIVATE_FORBIDDEN_MESSAGE);
  const normalized = normalizeLicenseKey(key);
  if (!(await verifyCached(normalized))) return fail("LICENSE_INVALID");
  const stored = storeLicenseKey(normalized);
  if (stored.error) return stored;
  return describeLicenseFor(userId);
};
