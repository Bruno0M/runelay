import { app } from "@/app";
import { env } from "@/config/env";
import { backfillApiKeyOwners } from "@/modules/api-keys/repositories/api-key.repository";
import { migrateAuth } from "@/modules/auth/lib/migrate-auth";
import { setupUrl } from "@/modules/auth/lib/setup-token";
import { countUsers } from "@/modules/auth/repositories/user.repository";
import { seedInstallKindOnStartup } from "@/modules/license/services/license.service";
import { rehashSourceUrls } from "@/modules/sources/repositories/source.repository";

await migrateAuth();
backfillApiKeyOwners();
rehashSourceUrls();
seedInstallKindOnStartup();

Bun.serve({
  hostname: env.HOST,
  port: env.PORT,
  idleTimeout: env.RUNELAY_IDLE_TIMEOUT_SECONDS,
  maxRequestBodySize: Math.max(env.RUNELAY_BODY_LIMIT_BYTES, env.RUNELAY_IMPORT_BODY_LIMIT_BYTES),
  fetch: app.fetch,
});

console.log(`runelay em ${env.PUBLIC_URL} · API em /v1 · MCP em /v1/mcp`);

if (countUsers() === 0) {
  console.log(`\nPrimeiro acesso: crie a conta dona por este link (só ele funciona):\n${setupUrl()}\n`);
}
