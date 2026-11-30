import { LICENSE_BUY_URL, LICENSE_PAGE_PATH } from "@runelay/shared";
import { createMiddleware } from "hono/factory";
import { env } from "@/config/env";
import { LICENSE_REQUIRED_MESSAGE, LICENSE_TOOL_CALL_METHOD } from "@/modules/license/constants/license.constants";
import { isLicensed } from "@/modules/license/services/license.service";
import type { AppEnv } from "@/shared/types/app.types";

interface JsonRpcMessage {
  id?: string | number | null;
  method?: string;
}

const licenseRequiredMessage = () =>
  LICENSE_REQUIRED_MESSAGE.replace("{activateUrl}", `${env.PUBLIC_URL}${LICENSE_PAGE_PATH}`).replace(
    "{buyUrl}",
    LICENSE_BUY_URL,
  );

const refusal = (id: JsonRpcMessage["id"]) => ({
  jsonrpc: "2.0",
  id: id ?? null,
  result: { content: [{ type: "text", text: licenseRequiredMessage() }], isError: true },
});

export const requireLicenseForToolCalls = createMiddleware<AppEnv>(async (c, next) => {
  if (c.req.method !== "POST" || (await isLicensed())) return next();
  const body = (await c.req.raw
    .clone()
    .json()
    .catch(() => null)) as JsonRpcMessage | JsonRpcMessage[] | null;
  const messages = Array.isArray(body) ? body : [body];
  const toolCalls = messages.filter((message) => message?.method === LICENSE_TOOL_CALL_METHOD);
  if (toolCalls.length === 0) return next();
  const refusals = toolCalls.map((message) => refusal(message?.id));
  return c.json(Array.isArray(body) ? refusals : refusals[0]);
});
