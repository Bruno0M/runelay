import { createMiddleware } from "hono/factory";
import { REDACTED_SEGMENT, SECRET_PATHS, TOKEN_LIKE_SEGMENT } from "@/shared/constants/edge.constants";

export const redactPath = (path: string) =>
  SECRET_PATHS.reduce((current, pattern) => current.replace(pattern, `$1${REDACTED_SEGMENT}`), path)
    .split("/")
    .map((segment) => (TOKEN_LIKE_SEGMENT.test(segment) ? REDACTED_SEGMENT : segment))
    .join("/");

export const accessLog = createMiddleware(async (c, next) => {
  const started = performance.now();
  await next();
  const elapsed = Math.round(performance.now() - started);
  console.log(`${c.req.method} ${redactPath(c.req.path)} ${c.res.status} ${elapsed}ms`);
});
