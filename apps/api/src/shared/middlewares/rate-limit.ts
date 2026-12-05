import { appError, type ErrorCode } from "@runelay/shared";
import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import { env } from "@/config/env";
import { consumeRateLimit } from "@/modules/auth/services/rate-limit.service";
import { AUTH_PATH_PREFIX, CREDENTIAL_PATH, PUBLIC_PATH_PREFIXES } from "@/shared/constants/edge.constants";
import { respondError } from "@/shared/http";
import { clientIp, rateLimitIp } from "@/shared/utils/client-ip";

export const rejectTooMany = (c: Context, code: ErrorCode, retryAfter: number) => {
  c.header("retry-after", String(retryAfter));
  if (!c.req.path.startsWith(AUTH_PATH_PREFIX)) return respondError(c, code);
  const { message } = appError(code);
  return c.json({ code, message }, 429);
};

export const limitKeys = (c: Context, limits: [string, number][]): Response | null => {
  for (const [key, limit] of limits) {
    const result = consumeRateLimit(key, limit);
    if (!result.allowed) return rejectTooMany(c, "RATE_LIMITED", result.retryAfter);
  }
  return null;
};

export const limitPrincipal = (c: Context, principal: string, organizationId: string | null) =>
  limitKeys(c, [
    [`principal:${principal}`, env.RUNELAY_RATE_LIMIT_PER_MINUTE],
    ...(organizationId ? [[`org:${organizationId}`, env.RUNELAY_ORG_RATE_LIMIT_PER_MINUTE] as [string, number]] : []),
  ]);

const isPublicPath = (path: string) => PUBLIC_PATH_PREFIXES.some((prefix) => path.startsWith(prefix));

export const publicRateLimit = createMiddleware(async (c, next) => {
  const address = clientIp(c);
  if (!address) return next();
  const ip = rateLimitIp(address);
  const limits: [string, number][] = [];
  if (isPublicPath(c.req.path)) limits.push([`ip:${ip}`, env.RUNELAY_IP_RATE_LIMIT_PER_MINUTE]);
  if (c.req.method === "POST" && CREDENTIAL_PATH.test(c.req.path)) {
    limits.push([`auth-ip:${ip}`, env.RUNELAY_AUTH_RATE_LIMIT_PER_MINUTE]);
  }
  return limitKeys(c, limits) ?? next();
});
