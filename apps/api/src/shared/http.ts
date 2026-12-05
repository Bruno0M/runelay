import { type AppError, appError, type ErrorCode, type Result } from "@runelay/shared";
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

const INTERNAL_CODES = new Set<ErrorCode>(["INTERNAL", "STORAGE_FAILED"]);

export const publicError = (error: AppError): AppError => {
  if (!INTERNAL_CODES.has(error.code)) return error;
  const generic = appError(error.code);
  if (error.message !== generic.message) console.error(`[${error.code}] ${error.message}`);
  return generic;
};

export const respond = <T>(c: Context, result: Result<T>, status: ContentfulStatusCode = 200) =>
  result.error
    ? c.json({ data: null, error: publicError(result.error) }, result.error.status as ContentfulStatusCode)
    : c.json({ data: result.data, error: null }, status);

export const respondError = (c: Context, code: ErrorCode, message?: string, details?: unknown) => {
  const error = publicError(appError(code, message, details));
  return c.json({ data: null, error }, error.status as ContentfulStatusCode);
};
