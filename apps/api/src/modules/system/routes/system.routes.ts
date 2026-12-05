import { activateLicenseSchema } from "@runelay/shared";
import { Hono } from "hono";
import { requireSession } from "@/modules/auth/middlewares/authenticate";
import { activateLicense, describeLicenseFor } from "@/modules/license/services/license.service";
import { describeVersion, startUpdate } from "@/modules/system/services/version.service";
import { respond } from "@/shared/http";
import type { SessionEnv } from "@/shared/types/app.types";
import { validate } from "@/shared/validator";

export const systemRoutes = new Hono<SessionEnv>()
  .use(requireSession)
  .get("/version", async (c) => respond(c, await describeVersion(c.var.userId)))
  .post("/update", (c) => respond(c, startUpdate(c.var.userId), 202))
  .get("/license", async (c) => respond(c, await describeLicenseFor(c.var.userId)))
  .post("/license", validate("json", activateLicenseSchema), async (c) =>
    respond(c, await activateLicense(c.var.userId, c.req.valid("json").key)),
  );
