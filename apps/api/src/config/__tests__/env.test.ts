import { expect, test } from "bun:test";
import { serverEnvSchema } from "@/config/env.schema";

const base = { RUNELAY_SECRET: "x".repeat(32) };

test("defaults keep self-hosted behavior and trust only the socket", () => {
  const env = serverEnvSchema.parse(base);
  expect(env.RUNELAY_TRUSTED_PROXY).toBe(0);
  expect(env.RUNELAY_QUOTAS).toBe(false);
  expect(env.RUNELAY_BODY_LIMIT_BYTES).toBe(1024 * 1024);
  expect(env.RUNELAY_IDLE_TIMEOUT_SECONDS).toBe(120);
});

test("parses the trusted proxy setting", () => {
  expect(serverEnvSchema.parse({ ...base, RUNELAY_TRUSTED_PROXY: "cloudflare" }).RUNELAY_TRUSTED_PROXY).toBe(
    "cloudflare",
  );
  expect(serverEnvSchema.parse({ ...base, RUNELAY_TRUSTED_PROXY: "2" }).RUNELAY_TRUSTED_PROXY).toBe(2);
  expect(serverEnvSchema.safeParse({ ...base, RUNELAY_TRUSTED_PROXY: "nginx" }).success).toBe(false);
});

test("cloud mode forces the hardened settings", () => {
  const env = serverEnvSchema.parse({
    ...base,
    RUNELAY_CLOUD_MODE: "true",
    RUNELAY_ENABLE_STDIO: "true",
    ALLOW_SIGNUP: "true",
    RUNELAY_TRUSTED_PROXY: "1",
  });
  expect(env).toMatchObject({
    RUNELAY_ENABLE_STDIO: false,
    ALLOW_SIGNUP: false,
    RUNELAY_TRUSTED_PROXY: "cloudflare",
    RUNELAY_QUOTAS: true,
  });
});
