import { fail, ok, type Result } from "@runelay/shared";

export const INSECURE_FLAG = "--insecure";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export const isLoopbackHost = (hostname: string) => LOOPBACK_HOSTS.has(hostname.toLowerCase());

export const allowsPlainHttp = (hostname: string) =>
  isLoopbackHost(hostname) || hostname.toLowerCase().endsWith(".ts.net");

export const wantsInsecure = (args: readonly string[] = process.argv) =>
  args.includes(INSECURE_FLAG) || process.env.RUNELAY_INSECURE === "1";

export const parseServerUrl = (raw: string, { insecure = false }: { insecure?: boolean } = {}): Result<string> => {
  const trimmed = raw.trim();
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const url = URL.parse(withScheme);
  if (!url?.hostname || url.username || url.password || url.search || url.hash)
    return fail("INVALID_INPUT", `${trimmed} isn't a valid runelay address.`);
  if (url.protocol !== "https:" && url.protocol !== "http:")
    return fail("INVALID_INPUT", `${trimmed} must start with https://.`);
  if (url.protocol === "http:" && !insecure && !allowsPlainHttp(url.hostname))
    return fail(
      "INVALID_INPUT",
      `Refusing plain http for ${url.host}: your key would travel unencrypted. Use https://, or pass ${INSECURE_FLAG} if you really mean it.`,
    );
  return ok(`${url.origin}${url.pathname.replace(/\/+$/, "")}`);
};

export const sameOrigin = (candidate: string, server: string) => {
  const left = URL.parse(candidate);
  const right = URL.parse(server);
  return Boolean(left && right && left.origin === right.origin);
};
