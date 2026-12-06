import { checkAgentKeySchema, createApiKeySchema, listApiKeysSchema, paginationSchema } from "@runelay/shared";
import { Hono } from "hono";
import {
  checkAgentApiKey,
  createApiKey,
  issueAgentApiKey,
  listApiKeys,
  listKeyActivity,
  removeApiKey,
} from "@/modules/api-keys/services/api-key.service";
import { requireOrganization, requireSession } from "@/modules/auth/middlewares/authenticate";
import { respond, respondError } from "@/shared/http";
import type { AppEnv, SessionEnv } from "@/shared/types/app.types";
import { validate } from "@/shared/validator";

const agentKeyRoutes = new Hono<AppEnv>()
  .use(requireOrganization)
  .post("/", validate("json", createApiKeySchema), async (c) => {
    if (!c.var.apiKeyId) return respondError(c, "API_KEY_REQUIRED");
    return respond(
      c,
      await issueAgentApiKey(c.var.organizationId, c.var.viewerId, c.var.apiKeyId, c.req.valid("json").name),
      201,
    );
  })
  .post("/check", validate("json", checkAgentKeySchema), async (c) => {
    if (!c.var.apiKeyId) return respondError(c, "API_KEY_REQUIRED");
    const { name, key } = c.req.valid("json");
    return respond(c, await checkAgentApiKey(c.var.organizationId, c.var.viewerId, name, key));
  });

const sessionKeyRoutes = new Hono<SessionEnv>()
  .use(requireSession)
  .get("/", validate("query", listApiKeysSchema), (c) => {
    const { owner, query } = c.req.valid("query");
    return respond(c, listApiKeys(c.var.organizationId, owner === "me" ? c.var.userId : null, query || null));
  })
  .post("/", validate("json", createApiKeySchema), async (c) =>
    respond(c, await createApiKey(c.var.organizationId, c.var.userId, c.req.valid("json").name), 201),
  )
  .get("/:id/activity", validate("query", paginationSchema), (c) => {
    const { cursor, limit } = c.req.valid("query");
    return respond(c, listKeyActivity(c.var.organizationId, c.var.userId, c.req.param("id"), cursor, limit));
  })
  .delete("/:id", (c) => respond(c, removeApiKey(c.var.organizationId, c.var.userId, c.req.param("id"))));

export const apiKeysRoutes = new Hono().route("/agent", agentKeyRoutes).route("/", sessionKeyRoutes);
