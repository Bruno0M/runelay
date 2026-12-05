import { isIPv6 } from "node:net";
import type { Context } from "hono";
import { env } from "@/config/env";
import { IPV4_MAPPED_PREFIX, IPV6_BUCKET_HEXTETS } from "@/shared/constants/edge.constants";

type SocketServer = { requestIP?: (request: Request) => { address: string } | null };

const socketIp = (c: Context) => (c.env as SocketServer | undefined)?.requestIP?.(c.req.raw)?.address ?? null;

const forwardedIp = (headers: Headers, hops: number) => {
  const chain = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  return chain.length >= hops ? (chain[chain.length - hops] ?? null) : null;
};

export const clientIp = (c: Context): string | null => {
  const proxy = env.RUNELAY_TRUSTED_PROXY;
  if (proxy === "cloudflare") return c.req.header("cf-connecting-ip")?.trim() || socketIp(c);
  if (proxy > 0) return forwardedIp(c.req.raw.headers, proxy) ?? socketIp(c);
  return socketIp(c);
};

const EMBEDDED_IPV4 = /(\d+)\.(\d+)\.(\d+)\.(\d+)$/;

const hextetsOf = (address: string) => {
  const hex = address.replace(EMBEDDED_IPV4, (_, a, b, c, d) =>
    [(Number(a) << 8) | Number(b), (Number(c) << 8) | Number(d)].map((part) => part.toString(16)).join(":"),
  );
  const [head = "", tail] = hex.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const gap = tail === undefined ? [] : Array<string>(8 - left.length - right.length).fill("0");
  return [...left, ...gap, ...right].map((part) => Number.parseInt(part, 16));
};

export const rateLimitIp = (ip: string) => {
  const address = ip.split("%")[0] ?? ip;
  if (!isIPv6(address)) return ip;
  const hextets = hextetsOf(address);
  if (IPV4_MAPPED_PREFIX.every((part, index) => hextets[index] === part)) {
    return hextets
      .slice(IPV4_MAPPED_PREFIX.length)
      .flatMap((part) => [part >> 8, part & 0xff])
      .join(".");
  }
  return `${hextets
    .slice(0, IPV6_BUCKET_HEXTETS)
    .map((part) => part.toString(16))
    .join(":")}::/64`;
};
