import { createSecretSchema, updateSecretSchema } from "@runelay/shared";
import { Hono } from "hono";
import { refuseApiKeys, requireOrganization } from "@/modules/auth/middlewares/authenticate";
import { requirePermission } from "@/modules/organizations/middlewares/require-permission";
import {
  SECRET_MANAGE_FORBIDDEN_MESSAGE,
  SECRET_SESSION_ONLY_MESSAGE,
} from "@/modules/secrets/constants/secret.constants";
import { createSecret, deleteSecret, listSecrets, updateSecret } from "@/modules/secrets/services/secret.service";
import { respond, respondError } from "@/shared/http";
import type { AppEnv } from "@/shared/types/app.types";
import { validate } from "@/shared/validator";

export const secretsRoutes = new Hono<AppEnv>()
  .use(requireOrganization)
  .use(refuseApiKeys(SECRET_SESSION_ONLY_MESSAGE))
  .use(requirePermission("secrets.manage", SECRET_MANAGE_FORBIDDEN_MESSAGE))
  .get("/", (c) => respond(c, listSecrets(c.var.organizationId)))
  .post("/", validate("json", createSecretSchema), (c) => {
    if (!c.var.userId) return respondError(c, "SESSION_REQUIRED");
    return respond(c, createSecret(c.var.organizationId, c.var.userId, c.req.valid("json")), 201);
  })
  .patch("/:id", validate("json", updateSecretSchema), (c) =>
    respond(c, updateSecret(c.var.organizationId, c.req.param("id"), c.req.valid("json"))),
  )
  .delete("/:id", (c) => respond(c, deleteSecret(c.var.organizationId, c.req.param("id"))));
