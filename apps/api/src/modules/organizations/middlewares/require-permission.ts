import type { TeamPermission } from "@runelay/shared";
import { createMiddleware } from "hono/factory";
import { ensurePermission } from "@/modules/organizations/services/permission.service";
import { respond } from "@/shared/http";

export const requirePermission = (permission: TeamPermission, message?: string) =>
  createMiddleware<{ Variables: { organizationId: string; viewerId: string | null } }>(async (c, next) => {
    const allowed = ensurePermission(c.var.organizationId, c.var.viewerId, permission, message);
    if (allowed.error) return respond(c, allowed);
    await next();
  });
