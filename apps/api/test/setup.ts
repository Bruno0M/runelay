import { mock } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { signLicense, TEST_LICENSE_PUBLIC_KEY } from "./license-helpers";

process.env.RUNELAY_SECRET = "test-secret-0123456789abcdef0123456789abcdef";
process.env.RUNELAY_DATA = mkdtempSync(join(tmpdir(), "runelay-test-"));
process.env.RUNELAY_SETUP_TOKEN = "test-setup-token-0123";
process.env.PUBLIC_URL = "http://localhost:4312";
process.env.ALLOW_SIGNUP = "true";
process.env.RUNELAY_TRUSTED_PROXY = "1";
process.env.GITHUB_CLIENT_ID = "test-github-client";
process.env.GITHUB_CLIENT_SECRET = "test-github-secret";
process.env.WEB_DIST = join(import.meta.dir, "fixtures/web");
process.env.RUNELAY_LICENSE = await signLicense();

const licenseConstants = await import("@/modules/license/constants/license.constants");
mock.module("@/modules/license/constants/license.constants", () => ({
  ...licenseConstants,
  LICENSE_PUBLIC_KEY: TEST_LICENSE_PUBLIC_KEY,
}));

const { migrateAuth } = await import("@/modules/auth/lib/migrate-auth");
await migrateAuth();
