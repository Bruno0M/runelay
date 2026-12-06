import { parseArgs } from "node:util";
import { attemptSync, fail, ok, type Result } from "@runelay/shared";
import { relativeTime } from "@/lib/format";
import { printJson, wantsJson } from "@/lib/json-output";
import { terminalText } from "@/lib/sanitize";
import { dim } from "@/lib/terminal";
import { resolveConnection } from "@/services/config.service";
import { listGrantedSecrets } from "@/services/runelay-api.service";

const USAGE =
  "Usage: runelay secrets [list] [--json]. Creating, rotating and deleting secrets happens only in the runelay dashboard.";

export const SECRETS_EMPTY_MESSAGE =
  "No secrets are granted to this key. Grant them in the runelay dashboard, under Secrets.";

export const secretsCommand = async (args: string[]): Promise<Result<null>> => {
  const parsed = attemptSync(
    () => parseArgs({ args, allowPositionals: true, options: { json: { type: "boolean" } } }),
    "INVALID_INPUT",
  );
  if (parsed.error) return fail("INVALID_INPUT", USAGE);
  const { positionals } = parsed.data;
  if (positionals.length > 1 || (positionals[0] && positionals[0] !== "list")) return fail("INVALID_INPUT", USAGE);

  const connection = resolveConnection();
  if (connection.error) return connection;
  const secrets = await listGrantedSecrets(connection.data);
  if (secrets.error) return secrets;
  const names = secrets.data.map(({ name, updatedAt }) => ({ name: terminalText(name, 64), updatedAt }));
  if (wantsJson(args)) {
    printJson({ ok: true, secrets: names });
    return ok(null);
  }
  if (!names.length) {
    console.log(SECRETS_EMPTY_MESSAGE);
    return ok(null);
  }
  for (const { name, updatedAt } of names)
    console.log(`${name}  ${dim(`updated ${relativeTime(Date.parse(updatedAt))}`)}`);
  return ok(null);
};
