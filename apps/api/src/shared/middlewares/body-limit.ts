import type { Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { createMiddleware } from "hono/factory";
import { env } from "@/config/env";
import { LARGE_BODY_PATH } from "@/shared/constants/edge.constants";
import { respondError } from "@/shared/http";

const onError = (c: Context) => respondError(c, "PAYLOAD_TOO_LARGE");

export const requestBodyLimit = createMiddleware(async (c, next) => {
  const maxSize = LARGE_BODY_PATH.test(c.req.path) ? env.RUNELAY_IMPORT_BODY_LIMIT_BYTES : env.RUNELAY_BODY_LIMIT_BYTES;
  return bodyLimit({ maxSize, onError })(c, next);
});
