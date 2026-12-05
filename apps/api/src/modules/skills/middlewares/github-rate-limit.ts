import { createMiddleware } from "hono/factory";
import { GITHUB_RATE_LIMIT_PER_ORG, GITHUB_RATE_WINDOW_MS } from "@/modules/skills/constants/skill.constants";
import { respondError } from "@/shared/http";
import type { AppEnv } from "@/shared/types/app.types";

const windows = new Map<string, number[]>();

export const resetGithubQuota = () => windows.clear();

export const consumeGithubQuota = (organizationId: string, now = Date.now()) => {
  const recent = (windows.get(organizationId) ?? []).filter((at) => now - at < GITHUB_RATE_WINDOW_MS);
  if (recent.length >= GITHUB_RATE_LIMIT_PER_ORG) {
    windows.set(organizationId, recent);
    return Math.ceil((GITHUB_RATE_WINDOW_MS - (now - (recent[0] ?? now))) / 1000);
  }
  recent.push(now);
  windows.set(organizationId, recent);
  return 0;
};

export const githubRateLimit = createMiddleware<AppEnv>(async (c, next) => {
  const retryAfter = consumeGithubQuota(c.var.organizationId);
  if (retryAfter > 0) {
    c.header("retry-after", String(retryAfter));
    return respondError(c, "RATE_LIMITED");
  }
  await next();
});
