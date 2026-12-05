import { env } from "@/config/env";
import {
  CROSS_ORIGIN_SAFE_HEADERS,
  FETCH_HEADERS_TIMEOUT_MS,
  MAX_REDIRECTS,
} from "@/modules/sources/constants/network.constants";
import { type ResolvedAddress, resolvePublicAddress } from "@/modules/sources/utils/private-address";

type PinnedInit = RequestInit & { tls?: { serverName?: string } };

const resolveTarget = async (url: URL): Promise<ResolvedAddress | null> => {
  if (url.protocol !== "https:" && url.protocol !== "http:")
    throw new Error(`Protocolo não permitido: ${url.protocol}`);
  if (env.RUNELAY_ALLOW_PRIVATE_URLS) return null;
  const resolved = await resolvePublicAddress(url.hostname);
  if (!resolved) {
    throw new Error(`${url.hostname} aponta para a rede interna. Libere com RUNELAY_ALLOW_PRIVATE_URLS=true.`);
  }
  return resolved;
};

const pin = (url: URL, resolved: ResolvedAddress | null, init: RequestInit | undefined): [URL, PinnedInit] => {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!resolved || resolved.address === host) return [url, { ...init }];
  const target = new URL(url);
  target.hostname = resolved.family === 6 ? `[${resolved.address}]` : resolved.address;
  const headers = new Headers(init?.headers);
  headers.set("host", url.host);
  const tls = url.protocol === "https:" ? { tls: { serverName: host } } : {};
  return [target, { ...init, headers, ...tls }];
};

const crossOriginInit = (init: RequestInit | undefined): RequestInit => {
  const headers = new Headers();
  for (const [name, value] of new Headers(init?.headers)) {
    if (CROSS_ORIGIN_SAFE_HEADERS.has(name)) headers.set(name, value);
  }
  return { ...init, headers };
};

const withHeadersTimeout = (init: RequestInit | undefined) => {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new Error("O servidor demorou demais para responder.")),
    FETCH_HEADERS_TIMEOUT_MS,
  );
  const signal = init?.signal ? AbortSignal.any([init.signal, controller.signal]) : controller.signal;
  return { signal, done: () => clearTimeout(timer) };
};

const send = async (url: URL, init: RequestInit | undefined) => {
  const [target, pinned] = pin(url, await resolveTarget(url), init);
  const { signal, done } = withHeadersTimeout(init);
  try {
    return await fetch(target, { ...pinned, signal, redirect: "manual" });
  } finally {
    done();
  }
};

export const guardedFetch = async (input: string | URL, init?: RequestInit): Promise<Response> => {
  let url = new URL(input);
  let request = init;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const response = await send(url, request);
    const location = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || !location) return response;
    if (init?.redirect === "manual") return response;
    if (init?.redirect === "error") throw new Error(`Redirecionamento recusado a partir de ${url.href}`);
    const next = new URL(location, url);
    if (url.protocol === "https:" && next.protocol === "http:") {
      throw new Error(`Redirecionamento de https para http recusado: ${next.origin}`);
    }
    const switchesToGet =
      response.status === 303 || ((response.status === 301 || response.status === 302) && request?.method === "POST");
    if (switchesToGet) request = { ...request, method: "GET", body: undefined };
    if (next.origin !== url.origin) {
      if (request?.body !== undefined && request.body !== null) {
        throw new Error(`Redirecionamento com corpo para outra origem recusado: ${next.origin}`);
      }
      request = crossOriginInit(request);
    }
    url = next;
  }
  throw new Error(`Redirecionamentos demais a partir de ${String(input)}`);
};
