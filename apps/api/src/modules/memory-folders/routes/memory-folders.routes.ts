import { createMemoryFolderSchema, updateMemoryFolderSchema } from "@runelay/shared";
import { Hono } from "hono";
import { requireOrganization } from "@/modules/auth/middlewares/authenticate";
import {
  createMemoryFolder,
  deleteMemoryFolder,
  listMemoryFolders,
  updateMemoryFolder,
} from "@/modules/memory-folders/services/memory-folder.service";
import { requirePermission } from "@/modules/organizations/middlewares/require-permission";
import { respond } from "@/shared/http";
import type { AppEnv } from "@/shared/types/app.types";
import { validate } from "@/shared/validator";

export const memoryFoldersRoutes = new Hono<AppEnv>()
  .use(requireOrganization)
  .get("/", (c) => respond(c, listMemoryFolders(c.var.organizationId, c.var.viewerId)))
  .post("/", requirePermission("folders.manage"), validate("json", createMemoryFolderSchema), (c) =>
    respond(c, createMemoryFolder(c.var.organizationId, c.req.valid("json"), c.var.viewerId), 201),
  )
  .patch("/:id", requirePermission("folders.manage"), validate("json", updateMemoryFolderSchema), (c) =>
    respond(c, updateMemoryFolder(c.var.organizationId, c.req.param("id"), c.req.valid("json"), c.var.viewerId)),
  )
  .delete("/:id", requirePermission("folders.manage"), (c) =>
    respond(c, deleteMemoryFolder(c.var.organizationId, c.req.param("id"))),
  );
