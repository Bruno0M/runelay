import { createSecretSchema, updateSecretSchema } from "@runelay/shared";
import { Hono } from "hono";
import { refuseApiKeys, requireOrganization } from "@/modules/auth/middlewares/authenticate";
import {
  SECRET_GRANTED_KEY_ONLY_MESSAGE,
  SECRET_SESSION_ONLY_MESSAGE,
} from "@/modules/secrets/constants/secret.constants";
import {
  createSecret,
  deleteSecret,
  listGrantedSecrets,
  listSecrets,
  updateSecret,
} from "@/modules/secrets/services/secret.service";
import { respond, respondError } from "@/shared/http";
import type { AppEnv } from "@/shared/types/app.types";
import { validate } from "@/shared/validator";

export const secretsRoutes = new Hono<AppEnv>()
  .use(requireOrganization)
  .get("/granted", (c) => {
    if (!c.var.apiKeyId) return respondError(c, "FORBIDDEN", SECRET_GRANTED_KEY_ONLY_MESSAGE);
    return respond(c, listGrantedSecrets(c.var.organizationId, c.var.apiKeyId));
  })
  .use(refuseApiKeys(SECRET_SESSION_ONLY_MESSAGE))
  .get("/", (c) => {
    const { organizationId, userId } = c.var;
    if (!userId) return respondError(c, "SESSION_REQUIRED");
    return respond(c, listSecrets(organizationId, userId));
  })
  .post("/", validate("json", createSecretSchema), (c) => {
    const { organizationId, userId } = c.var;
    if (!userId) return respondError(c, "SESSION_REQUIRED");
    return respond(c, createSecret(organizationId, userId, c.req.valid("json")), 201);
  })
  .patch("/:id", validate("json", updateSecretSchema), (c) => {
    const { organizationId, userId } = c.var;
    if (!userId) return respondError(c, "SESSION_REQUIRED");
    return respond(c, updateSecret(organizationId, userId, c.req.param("id"), c.req.valid("json")));
  })
  .delete("/:id", (c) => {
    const { organizationId, userId } = c.var;
    if (!userId) return respondError(c, "SESSION_REQUIRED");
    return respond(c, deleteSecret(organizationId, userId, c.req.param("id")));
  });
