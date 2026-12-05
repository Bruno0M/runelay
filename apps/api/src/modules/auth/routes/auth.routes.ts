import { ok } from "@runelay/shared";
import { Hono } from "hono";
import { AUTH_BASE_PATH, PUBLIC_AUTH_ROUTES } from "@/modules/auth/constants/auth.constants";
import { auth } from "@/modules/auth/lib/better-auth";
import { countUsers } from "@/modules/auth/repositories/user.repository";
import { respond, respondError } from "@/shared/http";
import type { AppEnv } from "@/shared/types/app.types";

const isPublicAuthRoute = (path: string) => {
  const route = path.slice(AUTH_BASE_PATH.length);
  return PUBLIC_AUTH_ROUTES.some((pattern) => pattern.test(route));
};

export const authRoutes = new Hono<AppEnv>()
  .on(["GET", "POST"], "/auth/*", async (c) => {
    if (!isPublicAuthRoute(c.req.path)) return respondError(c, "NOT_FOUND");
    return auth.handler(c.req.raw);
  })
  .get("/setup", (c) => respond(c, ok({ needsSetup: countUsers() === 0 })));
