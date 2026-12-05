import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Result } from "@runelay/shared";

export const toToolResponse = (result: Result<unknown>): CallToolResult => {
  const payload = result.error ? { error: result.error } : result.data;
  return {
    content: [{ type: "text", text: typeof payload === "string" ? payload : JSON.stringify(payload) }],
    ...(result.error ? { isError: true } : {}),
  };
};
