import { existsSync, readFileSync, statSync } from "node:fs";
import { hostname, userInfo } from "node:os";
import { type CliAuthPollView, fail, ok, type Result } from "@runelay/shared";
import { z } from "zod";
import { cliEnv } from "@/config/env";
import {
  DESKTOP_DISCOVERY_FILE,
  LOCAL_SERVER_URL,
  NO_BROWSER_FLAG,
  SERVER_ENV_FILE,
  USER_CODE_PATTERN,
} from "@/constants/cli.constants";
import { browserUrl, openBrowser } from "@/lib/browser";
import { terminalText } from "@/lib/sanitize";
import { isLoopbackHost, parseServerUrl, sameOrigin, wantsInsecure } from "@/lib/server-url";
import { accent, ask, bold, confirm, dim, hyperlink, interactive, mark } from "@/lib/terminal";
import { startStep } from "@/lib/ui";
import { isApiKey } from "@/services/agent-keys.service";
import { readStoredConfig, saveConfig } from "@/services/config.service";
import { checkHealth, pollCliAuth, revokeCurrentKey, startCliAuth } from "@/services/runelay-api.service";

export const normalizeUrl = (value: string, insecure = wantsInsecure()) => {
  const parsed = parseServerUrl(value, { insecure });
  return parsed.error ? null : parsed.data;
};

export interface DiscoveredServer {
  url: string;
  verified: boolean;
}

const ownedByCurrentUser = (file: string) => {
  if (typeof process.getuid !== "function") return true;
  const stats = statSync(file);
  return stats.uid === process.getuid() && (stats.mode & 0o022) === 0;
};

export const isOwnProcess = (pid: unknown) => {
  if (typeof pid !== "number" || !Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const loopbackUrl = (value: string) => {
  const url = normalizeUrl(value, false);
  return url && isLoopbackHost(new URL(url).hostname) ? url : null;
};

const urlFromServerEnv = (): DiscoveredServer | null => {
  if (!existsSync(SERVER_ENV_FILE)) return null;
  try {
    if (!ownedByCurrentUser(SERVER_ENV_FILE)) return null;
    const line = readFileSync(SERVER_ENV_FILE, "utf8").match(/^PUBLIC_URL=(.+)$/m)?.[1];
    const url = line ? normalizeUrl(line.replace(/^["']|["']$/g, ""), false) : null;
    return url ? { url, verified: false } : null;
  } catch {
    return null;
  }
};

const urlFromDesktop = (): DiscoveredServer | null => {
  if (!existsSync(DESKTOP_DISCOVERY_FILE)) return null;
  try {
    if (!ownedByCurrentUser(DESKTOP_DISCOVERY_FILE)) return null;
    const { url, pid } = JSON.parse(readFileSync(DESKTOP_DISCOVERY_FILE, "utf8")) as { url?: unknown; pid?: unknown };
    if (typeof url !== "string" || !isOwnProcess(pid)) return null;
    const local = loopbackUrl(url);
    return local ? { url: local, verified: true } : null;
  } catch {
    return null;
  }
};

export const discoverUrl = async (): Promise<DiscoveredServer | null> => {
  const candidates = [urlFromDesktop(), urlFromServerEnv(), { url: LOCAL_SERVER_URL, verified: false }];
  for (const candidate of candidates) {
    if (candidate && (await checkHealth(candidate.url))) return candidate;
  }
  return null;
};

const askForUrl = async (insecure: boolean): Promise<string> => {
  const answer = parseServerUrl(await ask("Your runelay address", LOCAL_SERVER_URL), { insecure });
  if (answer.error) {
    console.log(`${mark.warn} ${answer.error.message}`);
    return askForUrl(insecure);
  }
  if (await checkHealth(answer.data)) return answer.data;
  console.log(`${mark.warn} No runelay found at ${answer.data}/health. Check the address.`);
  return askForUrl(insecure);
};

export interface SignInOptions {
  browser?: boolean;
  discover?: boolean;
  insecure?: boolean;
}

const chooseUrl = async (
  argument: string | undefined,
  discover: boolean,
  insecure: boolean,
): Promise<Result<string>> => {
  const given = argument ?? cliEnv.RUNELAY_URL;
  if (given) {
    const url = parseServerUrl(given, { insecure });
    if (url.error) return url;
    return (await checkHealth(url.data))
      ? ok(url.data)
      : fail("UPSTREAM_FAILED", `No runelay found at ${url.data}/health.`);
  }
  const found = await discoverUrl();
  if (discover && found?.verified) return ok(found.url);
  if (!interactive)
    return fail(
      "INVALID_INPUT",
      found
        ? `Found a runelay at ${found.url}, but couldn't confirm it belongs to you. Pass the address: runelay login ${found.url}`
        : "No interactive terminal. Pass the address: runelay login https://runelay.example.com",
    );
  if (found && (await confirm(`Found runelay at ${bold(found.url)}. Use it?`))) return ok(found.url);
  return ok(await askForUrl(insecure));
};

export interface CliChallenge {
  userCode: string;
  pollToken: string;
  verificationUrl: string;
  expiresAt: string;
  intervalSeconds: number;
}

const challengeSchema = z.object({
  user_code: z.string().optional(),
  userCode: z.string().optional(),
  code: z.string().optional(),
  pollToken: z.string().min(16).max(512),
  verificationUrl: z.string().max(2048).optional(),
  verification_uri: z.string().max(2048).optional(),
  expiresAt: z.string().refine((value) => !Number.isNaN(Date.parse(value))),
  intervalSeconds: z.number().int().min(1).max(60),
});

export const readChallenge = (raw: unknown, serverUrl: string): Result<CliChallenge> => {
  const parsed = challengeSchema.safeParse(raw);
  if (!parsed.success) return fail("UPSTREAM_FAILED", "The server sent an invalid sign-in request.");
  const { user_code, userCode, code, pollToken, verificationUrl, verification_uri, expiresAt, intervalSeconds } =
    parsed.data;
  const shownCode = user_code ?? userCode ?? code ?? "";
  if (!USER_CODE_PATTERN.test(shownCode)) return fail("UPSTREAM_FAILED", "The server sent an invalid sign-in code.");
  const link = browserUrl(verificationUrl ?? verification_uri ?? "");
  if (!link || !sameOrigin(link, serverUrl))
    return fail("UPSTREAM_FAILED", "The server sent a sign-in link for another address. Not opening it.");
  const { origin, pathname } = new URL(link);
  return ok({
    userCode: shownCode.toUpperCase(),
    pollToken,
    verificationUrl: `${origin}${pathname}`,
    expiresAt,
    intervalSeconds,
  });
};

const deviceName = () => {
  const host = hostname().replace(/\.local$/, "");
  const user = (() => {
    if (process.env.USER) return process.env.USER;
    try {
      return userInfo().username;
    } catch {
      return "";
    }
  })();
  return (user ? `${user}@${host}` : host).slice(0, 80);
};

const waitForApproval = async (
  url: string,
  pollToken: string,
  intervalSeconds: number,
  expiresAt: string,
): Promise<Result<CliAuthPollView>> => {
  const step = startStep("Waiting for approval in the browser");
  while (Date.now() < Date.parse(expiresAt)) {
    await Bun.sleep(intervalSeconds * 1000);
    const polled = await pollCliAuth(url, pollToken);
    if (polled.error) {
      step.fail(polled.error.message);
      return polled;
    }
    if (polled.data.status === "approved") {
      step.done("approved");
      return polled;
    }
    if (polled.data.status === "expired") break;
  }
  step.fail("the code expired");
  return fail("CLI_AUTH_NOT_FOUND", "The code expired before it was approved. Run runelay login again.");
};

const revokePrevious = async (previous: { url: string; apiKey: string; insecure?: boolean }) => {
  const url = parseServerUrl(previous.url, { insecure: previous.insecure === true });
  if (url.error || !isApiKey(previous.apiKey)) return;
  await revokeCurrentKey({ url: url.data, apiKey: previous.apiKey, fromEnv: false });
};

export const signIn = async (
  argument?: string,
  { browser = true, discover = false, insecure = wantsInsecure() }: SignInOptions = {},
): Promise<Result<null>> => {
  const url = await chooseUrl(argument, discover, insecure);
  if (url.error) return url;
  const started = await startCliAuth(url.data, deviceName());
  if (started.error) return started;
  const challenge = readChallenge(started.data, url.data);
  if (challenge.error) return challenge;
  const { userCode, pollToken, verificationUrl, expiresAt, intervalSeconds } = challenge.data;

  console.log(`\n${mark.step} Your code: ${bold(accent(userCode))}`);
  const opened = browser && openBrowser(verificationUrl);
  console.log(
    opened
      ? dim(
          `  Opened the browser. Type the code there. If it didn't open, go to ${hyperlink(verificationUrl, verificationUrl)}`,
        )
      : `  Open ${bold(hyperlink(verificationUrl, verificationUrl))} and type the code.`,
  );
  console.log(dim("  Only approve if you just ran this command yourself."));

  const approved = await waitForApproval(url.data, pollToken, intervalSeconds, expiresAt);
  if (approved.error) return approved;
  const { apiKey } = approved.data;
  if (!apiKey) return fail("UPSTREAM_FAILED", "The server approved but sent no key. Run runelay login again.");
  if (!isApiKey(apiKey))
    return fail("UPSTREAM_FAILED", "The server sent a key in an unexpected format. Not saving it.");
  const organizationName = terminalText(approved.data.organizationName ?? "", 120);

  const previous = readStoredConfig();
  const plainHttp = Boolean(parseServerUrl(url.data).error);
  const saved = saveConfig({ url: url.data, apiKey, organizationName, ...(plainHttp ? { insecure: true } : {}) });
  if (saved.error) return saved;
  if (previous.data && previous.data.apiKey !== apiKey) await revokePrevious(previous.data);

  console.log(`${mark.ok} Signed in to ${bold(organizationName || url.data)}`);
  return ok(null);
};

export const loginCommand = async (args: string[] = []): Promise<Result<null>> => {
  const signedIn = await signIn(
    args.find((arg) => !arg.startsWith("-")),
    { browser: !args.includes(NO_BROWSER_FLAG) },
  );
  if (signedIn.error) return signedIn;
  console.log(`${accent("→")} ${bold("Next step:")} runelay setup`);
  return ok(null);
};
